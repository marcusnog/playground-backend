import { Usuario } from '@prisma/client'
import { PermissoesModulo } from '../types/permissions'

export type UsuarioSessao = {
  id: string
  apelido: string
  permissoes: PermissoesModulo
  usaCaixa: boolean
  caixaId?: string
}

/** Converte o registro do banco (permissões em colunas) para o formato usado pela API. */
export function toUsuarioSessao(usuario: Usuario): UsuarioSessao {
  return {
    id: usuario.id,
    apelido: usuario.apelido,
    usaCaixa: usuario.usaCaixa,
    caixaId: usuario.caixaId ?? undefined,
    permissoes: {
      acompanhamento: usuario.acompanhamento,
      lancamento: usuario.lancamento,
      caixa: {
        abertura: usuario.caixaAbertura,
        fechamento: usuario.caixaFechamento,
        sangria: usuario.caixaSangria,
        suprimento: usuario.caixaSuprimento,
      },
      estacionamento: {
        cadastro: usuario.estacionamentoCadastro,
        caixa: {
          abertura: usuario.estacionamentoCaixaAbertura,
          fechamento: usuario.estacionamentoCaixaFechamento,
        },
        lancamento: usuario.estacionamentoLancamento,
        acompanhamento: usuario.estacionamentoAcompanhamento,
      },
      relatorios: usuario.relatorios,
      parametros: {
        empresa: usuario.parametrosEmpresa,
        formasPagamento: usuario.parametrosFormasPagamento,
        brinquedos: usuario.parametrosBrinquedos,
      },
      clientes: usuario.clientes,
      autorizarCancelamentosEDescontos: usuario.autorizarCancelamentosEDescontos,
      cortesia: usuario.cortesia,
    },
  }
}
