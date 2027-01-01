import { expect, it } from 'vitest'
import { escalarTitulares } from '../../src/motor/escalar'
import { lerPack } from '../../src/pack/lerPack'
import { packValido } from './packTeste'

const com = (...linhas: string[]) => lerPack({ ...packValido(), 'staff.csv': ['id,nome,time,funcao,qualidade', ...linhas].join('\n') })

it('sem staff.csv o pack vale, e a qualidade é a mediana', () => {
  const { mundo, problemas } = lerPack(packValido())
  expect(problemas).toEqual([])
  expect(mundo!.staff).toEqual([])
  expect(escalarTitulares(mundo!, 't1')).toMatchObject({ tecnico: 50, analista: 50 })
})

it('a qualidade da staff vale no draft, e quem falta fica na mediana', () => {
  const { mundo } = com('a,Ana,t1,tecnico,80', 'b,Bia,t2,analista,30')
  expect(mundo!.staff[0]).toEqual({ id: 'a', nome: 'Ana', timeId: 't1', funcao: 'tecnico', qualidade: 80 })
  expect(escalarTitulares(mundo!, 't1')).toMatchObject({ tecnico: 80, analista: 50 })
  expect(escalarTitulares(mundo!, 't2')).toMatchObject({ tecnico: 50, analista: 30 })
})

it('profissional sem time é lido como livre, e pode haver vários na mesma função', () => {
  const { mundo, problemas } = com('a,Ana,,tecnico,80', 'b,Bia,,tecnico,30', 'c,Caio,t1,tecnico,40')
  expect(problemas).toEqual([])
  expect(mundo!.staff.map((s) => s.timeId)).toEqual(['', '', 't1'])
  expect(escalarTitulares(mundo!, 't1').tecnico).toBe(40)
  expect(escalarTitulares(mundo!, 't2').tecnico).toBe(50)
})

it('duas pessoas na mesma função e função que não existe são apontadas', () => {
  expect(com('a,Ana,t1,tecnico,80', 'b,Bia,t1,tecnico,30').problemas).toMatchObject([{ linha: 3, coluna: 'funcao', mensagem: 'O time "t1" já tem alguém nesta função.' }])
  expect(com('a,Ana,t1,massagista,80').problemas).toMatchObject([{ linha: 2, coluna: 'funcao', mensagem: 'Função "massagista" não existe. Use tecnico, analista ou olheiro.' }])
})
