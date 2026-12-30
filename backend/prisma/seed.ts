import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

const emProducao = process.env.NODE_ENV === 'production'

/**
 * Define a senha de um usuário padrão sem desfazer trocas feitas pelo sistema.
 *
 * - Usuário novo: usa a variável de ambiente (obrigatória em produção).
 * - Usuário existente: mantém a senha atual, exceto se ela ainda for a padrão
 *   pública e houver uma variável de ambiente para substituí-la.
 * - SEED_RESET_PASSWORDS=true força a senha da variável (recuperação de acesso).
 */
async function resolverSenha(apelido: string, envVar: string, senhaPadrao: string) {
  const senhaEnv = process.env[envVar]
  const existente = await prisma.usuario.findUnique({ where: { apelido } })

  if (!existente) {
    if (!senhaEnv && emProducao) {
      console.error(`❌ Usuário ${apelido} não criado: defina ${envVar} em produção.`)
      return { criar: null, atualizar: undefined }
    }
    return { criar: await bcrypt.hash(senhaEnv || senhaPadrao, 10), atualizar: undefined }
  }

  const usaSenhaPadrao = await bcrypt.compare(senhaPadrao, existente.senha)
  const forcarReset = process.env.SEED_RESET_PASSWORDS === 'true'
  if (senhaEnv && (forcarReset || (usaSenhaPadrao && senhaEnv !== senhaPadrao))) {
    console.log(`🔑 Senha do ${apelido} substituída pela definida em ${envVar}`)
    return { criar: existente.senha, atualizar: await bcrypt.hash(senhaEnv, 10) }
  }
  if (usaSenhaPadrao && emProducao) {
    console.warn(`⚠️  ${apelido} ainda usa a senha padrão, que é pública. Defina ${envVar} ou troque a senha.`)
  }
  return { criar: existente.senha, atualizar: undefined }
}

async function main() {
  console.log('🌱 Iniciando seed do banco de dados...')

  // Criar formas de pagamento padrão
  const formasPagamento = await Promise.all([
    prisma.formaPagamento.upsert({
      where: { id: 'dinheiro' },
      update: {},
      create: {
        id: 'dinheiro',
        descricao: 'Dinheiro',
        status: 'ativo',
      },
    }),
    prisma.formaPagamento.upsert({
      where: { id: 'pix' },
      update: {},
      create: {
        id: 'pix',
        descricao: 'PIX',
        status: 'ativo',
      },
    }),
    prisma.formaPagamento.upsert({
      where: { id: 'debito' },
      update: {},
      create: {
        id: 'debito',
        descricao: 'Débito',
        status: 'ativo',
      },
    }),
    prisma.formaPagamento.upsert({
      where: { id: 'cortesia' },
      update: {},
      create: {
        id: 'cortesia',
        descricao: 'Cortesia',
        status: 'ativo',
      },
    }),
  ])

  console.log(`✅ Criadas ${formasPagamento.length} formas de pagamento`)

  // Criar parâmetros padrão
  const parametros = await prisma.parametros.upsert({
    where: { id: 'global' },
    update: {},
    create: {
      id: 'global',
      valorInicialMinutos: 30,
      valorInicialReais: 20,
      valorCicloMinutos: 10,
      valorCicloReais: 7.5,
      cicloToleranciaMinutos: 0,
      empresaNome: 'Parque Infantil',
      empresaCnpj: '00.000.000/0000-00',
      empresaLogoUrl: '',
      pixChave: '',
      pixCidade: 'Sua Cidade',
    },
  })

  console.log('✅ Parâmetros criados')

  // Criar usuário master (administrador com todas as permissões)
  const senhaMaster = await resolverSenha('master', 'MASTER_PASSWORD', 'master123')
  if (senhaMaster.criar) {
    await prisma.usuario.upsert({
      where: { apelido: 'master' },
      update: {
        senha: senhaMaster.atualizar,
        // Garantir que master sempre tenha todas as permissões
        acompanhamento: true,
        lancamento: true,
        caixaAbertura: true,
        caixaFechamento: true,
        caixaSangria: true,
        caixaSuprimento: true,
        estacionamentoCadastro: true,
        estacionamentoCaixaAbertura: true,
        estacionamentoCaixaFechamento: true,
        estacionamentoLancamento: true,
        estacionamentoAcompanhamento: true,
        relatorios: true,
        parametrosEmpresa: true,
        parametrosFormasPagamento: true,
        parametrosBrinquedos: true,
        clientes: true,
        autorizarCancelamentosEDescontos: true,
        cortesia: true,
      },
      create: {
        nomeCompleto: 'Usuário Master',
        apelido: 'master',
        contato: 'master@playground.com',
        senha: senhaMaster.criar,
        acompanhamento: true,
        lancamento: true,
        caixaAbertura: true,
        caixaFechamento: true,
        caixaSangria: true,
        caixaSuprimento: true,
        estacionamentoCadastro: true,
        estacionamentoCaixaAbertura: true,
        estacionamentoCaixaFechamento: true,
        estacionamentoLancamento: true,
        estacionamentoAcompanhamento: true,
        relatorios: true,
        parametrosEmpresa: true,
        parametrosFormasPagamento: true,
        parametrosBrinquedos: true,
        clientes: true,
        autorizarCancelamentosEDescontos: true,
        cortesia: true,
      },
    })
    console.log('✅ Usuário master verificado')
  }

  // Criar usuário admin (compatibilidade)
  const senhaAdmin = await resolverSenha('admin', 'ADMIN_PASSWORD', 'admin')
  if (senhaAdmin.criar) {
    await prisma.usuario.upsert({
      where: { apelido: 'admin' },
      update: {
        senha: senhaAdmin.atualizar,
        // Garantir que admin sempre tenha todas as permissões
        acompanhamento: true,
        lancamento: true,
        caixaAbertura: true,
        caixaFechamento: true,
        caixaSangria: true,
        caixaSuprimento: true,
        estacionamentoCadastro: true,
        estacionamentoCaixaAbertura: true,
        estacionamentoCaixaFechamento: true,
        estacionamentoLancamento: true,
        estacionamentoAcompanhamento: true,
        relatorios: true,
        parametrosEmpresa: true,
        parametrosFormasPagamento: true,
        parametrosBrinquedos: true,
        clientes: true,
        autorizarCancelamentosEDescontos: true,
        cortesia: true,
      },
      create: {
        nomeCompleto: 'Administrador',
        apelido: 'admin',
        contato: 'admin@playground.com',
        senha: senhaAdmin.criar,
        acompanhamento: true,
        lancamento: true,
        caixaAbertura: true,
        caixaFechamento: true,
        caixaSangria: true,
        caixaSuprimento: true,
        estacionamentoCadastro: true,
        estacionamentoCaixaAbertura: true,
        estacionamentoCaixaFechamento: true,
        estacionamentoLancamento: true,
        estacionamentoAcompanhamento: true,
        relatorios: true,
        parametrosEmpresa: true,
        parametrosFormasPagamento: true,
        parametrosBrinquedos: true,
        clientes: true,
        autorizarCancelamentosEDescontos: true,
        cortesia: true,
      },
    })
    console.log('✅ Usuário admin verificado')
  }

  console.log('🎉 Seed concluído com sucesso!')
}

main()
  .catch((e) => {
    console.error('❌ Erro ao executar seed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

