/** O armazenamento do aparelho: uma lista de chaves e valores em IndexedDB. */
export interface Loja {
  ler(chave: string): Promise<unknown>
  por(chave: string, valor: unknown): Promise<void>
  tirar(chave: string): Promise<void>
  chaves(): Promise<string[]>
  /** Na mesma ordem de `chaves`. */
  todos(): Promise<unknown[]>
}

export interface Banco {
  /** Tudo o que `fazer` gravar vale junto, ou nada vale. Dentro dela, só se espera pela própria loja. */
  transacao<T>(modo: IDBTransactionMode, fazer: (l: Loja) => Promise<T>): Promise<T>
}

const NOME = 'moba-manager'
const LOJA = 'guarda'

const pedido = <T,>(p: IDBRequest<T>) =>
  new Promise<T>((ok, falha) => {
    p.onsuccess = () => ok(p.result)
    p.onerror = () => falha(p.error)
  })

export const semEspaco = (e: unknown) => (e as { name?: unknown } | null)?.name === 'QuotaExceededError'

export function criarBanco(fabrica: IDBFactory = indexedDB): Banco {
  let aberto: Promise<IDBDatabase> | null = null

  const abrir = () => {
    aberto ??= new Promise<IDBDatabase>((ok, falha) => {
      const p = fabrica.open(NOME, 1)
      p.onupgradeneeded = () => p.result.createObjectStore(LOJA)
      p.onsuccess = () => {
        const esquecer = () => { aberto = null }
        p.result.onclose = esquecer
        // Outra aba com uma versão nova do banco precisa que esta solte a conexão.
        p.result.onversionchange = () => { p.result.close(); esquecer() }
        ok(p.result)
      }
      p.onerror = () => falha(p.error)
    })
    aberto.catch(() => { aberto = null })
    return aberto
  }

  async function tentar<T>(modo: IDBTransactionMode, fazer: (l: Loja) => Promise<T>): Promise<T> {
    const t = (await abrir()).transaction(LOJA, modo)
    const fim = new Promise<void>((ok, falha) => {
      t.oncomplete = () => ok()
      t.onabort = () => falha(t.error)
    })
    // Se `fazer` falhar, o erro dele é o que vale.
    fim.catch(() => {})
    const loja = t.objectStore(LOJA)
    try {
      const valor = await fazer({
        ler: async (k) => pedido(loja.get(k)),
        por: async (k, v) => { await pedido(loja.put(v, k)) },
        tirar: async (k) => { await pedido(loja.delete(k)) },
        chaves: async () => (await pedido(loja.getAllKeys())).map(String),
        todos: async () => pedido(loja.getAll()),
      })
      await fim
      return valor
    } catch (e) {
      try { t.abort() } catch { /* já tinha terminado */ }
      throw e ?? new Error('O aparelho não conseguiu gravar.')
    }
  }

  return {
    async transacao(modo, fazer) {
      try {
        return await tentar(modo, fazer)
      } catch (e) {
        if (semEspaco(e)) throw e
        // O iPhone derruba a conexão quando o jogo fica em segundo plano. Uma nova costuma resolver.
        const velho = aberto
        aberto = null
        void velho?.then((b) => b.close(), () => {})
        return tentar(modo, fazer)
      }
    },
  }
}
