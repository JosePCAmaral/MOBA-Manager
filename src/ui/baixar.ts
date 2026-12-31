/**
 * Entrega um arquivo ao jogador. No celular, abre o compartilhamento do aparelho, quando ele aceita o arquivo:
 * no iPhone, um jogo na tela de início nem sempre consegue baixar.
 */
export async function entregar(blob: Blob, nome: string): Promise<void> {
  const arquivo = new File([blob], nome, { type: blob.type })
  const celular = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false
  if (celular && navigator.canShare?.({ files: [arquivo] })) {
    try {
      return await navigator.share({ files: [arquivo], title: nome })
    } catch (e) {
      // Fechar a janela de compartilhar é uma escolha, não uma falha.
      if ((e as DOMException).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = nome
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
