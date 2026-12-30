import { Brinquedo, Lancamento, Parametros } from '@prisma/client'

// Mesmas regras de src/services/utils.ts do frontend. Ao mudar uma, mude a outra.

type Regras = {
  inicialMinutos: number | null
  valorInicial: number
  cicloMinutos: number | null
  valorCiclo: number
  toleranciaMinutos: number
  valorCiclo2: number | null
  cicloTier2Minutos: number | null
}

type LancamentoPreco = Pick<
  Lancamento,
  'dataHora' | 'nomeCrianca' | 'quantidade' | 'tempoSolicitadoMin' | 'valorCalculado' | 'criancasAdicionaisJson'
>

/** Folga para tela desatualizada e relógio do aparelho diferente do servidor. */
const FOLGA_MINUTOS = 5

const arredondar = (valor: number) => Math.round(valor * 100) / 100

function resolverRegras(parametros: Parametros, brinquedo: Brinquedo | null): Regras {
  if (brinquedo) {
    return {
      inicialMinutos: brinquedo.inicialMinutos,
      valorInicial: brinquedo.valorInicial,
      cicloMinutos: brinquedo.cicloMinutos,
      valorCiclo: brinquedo.valorCiclo,
      toleranciaMinutos: brinquedo.cicloToleranciaMinutos ?? 0,
      valorCiclo2: brinquedo.valorCiclo2,
      cicloTier2Minutos: brinquedo.cicloTier2Minutos,
    }
  }
  return {
    inicialMinutos: parametros.valorInicialMinutos,
    valorInicial: parametros.valorInicialReais,
    cicloMinutos: parametros.valorCicloMinutos,
    valorCiclo: parametros.valorCicloReais,
    toleranciaMinutos: parametros.cicloToleranciaMinutos ?? 0,
    valorCiclo2: null,
    cicloTier2Minutos: null,
  }
}

function calcularCiclos(excedente: number, regras: Regras, inicialMinutos: number, cicloMinutos: number): number {
  if (excedente <= 0) return 0
  const ciclo = Math.max(1, cicloMinutos)
  const resto = excedente % ciclo
  const ciclosPagos = Math.floor(excedente / ciclo) + (resto > regras.toleranciaMinutos ? 1 : 0)
  const inicioFaixa2 =
    regras.cicloTier2Minutos == null ? Infinity : Math.max(0, regras.cicloTier2Minutos - inicialMinutos)

  let total = 0
  for (let i = 0; i < ciclosPagos; i += 1) {
    total += regras.valorCiclo2 != null && i * ciclo >= inicioFaixa2 ? regras.valorCiclo2 : regras.valorCiclo
  }
  return arredondar(total)
}

function calcularValor(minutos: number, regras: Regras): number {
  const { inicialMinutos, cicloMinutos, valorInicial } = regras
  if (inicialMinutos == null || cicloMinutos == null || minutos <= inicialMinutos) return valorInicial
  if (inicialMinutos <= 0) return valorInicial
  const periodos = Math.floor(minutos / inicialMinutos)
  const resto = minutos - periodos * inicialMinutos
  return arredondar(periodos * valorInicial + calcularCiclos(resto, regras, inicialMinutos, cicloMinutos))
}

function contarCriancas(criancasAdicionaisJson: string | null): number {
  if (!criancasAdicionaisJson) return 1
  try {
    const adicionais: unknown = JSON.parse(criancasAdicionaisJson)
    return 1 + (Array.isArray(adicionais) ? adicionais.length : 0)
  } catch {
    return 1
  }
}

/** Menor valor que pode ser cobrado agora sem autorização de supervisor. */
export function calcularValorMinimoSemDesconto(
  lancamento: LancamentoPreco,
  parametros: Parametros | null,
  brinquedo: Brinquedo | null,
  agora: Date = new Date()
): number {
  const isQuantidade = lancamento.quantidade != null || lancamento.nomeCrianca === 'Quantidade'
  if (!parametros || isQuantidade) return lancamento.valorCalculado

  const regras = resolverRegras(parametros, brinquedo)
  const temCiclos = regras.inicialMinutos != null && regras.cicloMinutos != null
  const decorrido = Math.floor((agora.getTime() - lancamento.dataHora.getTime()) / 60000)

  let minimo = Infinity
  for (let m = decorrido - FOLGA_MINUTOS; m <= decorrido + FOLGA_MINUTOS; m += 1) {
    let minutos = Math.max(0, m)
    if (!temCiclos && lancamento.tempoSolicitadoMin != null) {
      minutos = Math.min(minutos, lancamento.tempoSolicitadoMin)
    }
    minimo = Math.min(minimo, calcularValor(minutos, regras))
  }
  return minimo * contarCriancas(lancamento.criancasAdicionaisJson)
}
