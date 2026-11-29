import React, { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import {
  Calendar,
  Clock,
  Sparkles,
  UserCheck,
  LogOut,
  Plus,
  CheckCircle2,
  Trash2,
  Phone,
  User,
  Lock
} from 'lucide-react'

const HORARIOS_DISPONIVEIS = [
  '09:00',
  '10:30',
  '12:00',
  '14:00',
  '15:30',
  '17:00',
  '18:30',
]

export default function App() {
  const [modo, setModo] = useState('cliente') // 'cliente' | 'admin'
  const [servicos, setServicos] = useState([])
  const [agendamentos, setAgendamentos] = useState([])
  const [horariosOcupados, setHorariosOcupados] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [mensagem, setMensagem] = useState(null)

  // Formulário de agendamento da cliente
  const [servicoId, setServicoId] = useState('')
  const [dataAgendamento, setDataAgendamento] = useState(() => {
    const hoje = new Date()
    return hoje.toISOString().split('T')[0]
  })
  const [horaAgendamento, setHoraAgendamento] = useState('')
  const [clienteNome, setClienteNome] = useState('')
  const [clienteWhatsapp, setClienteWhatsapp] = useState('')

  // Autenticação e painel administrativo
  const [usuario, setUsuario] = useState(null)
  const [emailLogin, setEmailLogin] = useState('')
  const [passwordLogin, setPasswordLogin] = useState('')
  const [erroLogin, setErroLogin] = useState('')

  // Novo serviço no painel
  const [novoServicoNome, setNovoServicoNome] = useState('')
  const [novoServicoPreco, setNovoServicoPreco] = useState('')
  const [novoServicoDuracao, setNovoServicoDuracao] = useState('60')

  useEffect(() => {
    carregarServicos()
    verificarSessao()

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUsuario(session?.user ?? null)
      if (session?.user) {
        carregarAgendamentosAdmin()
      } else {
        setAgendamentos([])
      }
    })

    return () => {
      authListener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (dataAgendamento) {
      carregarHorariosOcupados(dataAgendamento)
    }
  }, [dataAgendamento])

  async function verificarSessao() {
    const { data } = await supabase.auth.getSession()
    const userAtual = data?.session?.user ?? null
    setUsuario(userAtual)
    if (userAtual) {
      carregarAgendamentosAdmin()
    }
  }

  async function carregarServicos() {
    setCarregando(true)
    const { data, error } = await supabase
      .from('servicos')
      .select('*')
      .order('nome', { ascending: true })

    if (!error && data) {
      setServicos(data)
      if (data.length > 0 && !servicoId) {
        setServicoId(String(data[0].id))
      }
    }
    setCarregando(false)
  }

async function carregarHorariosOcupados(dataSelecionada) {
  const { data, error } = await supabase.rpc('obtener_horarios_ocupados', {
    p_data: dataSelecionada
  })

  if (error) {
    console.error('Erro ao carregar horários ocupados:', error)
    setHorariosOcupados([])
    return
  }

  setHorariosOcupados((data || []).map((item) => item.hora_inicio?.slice(0, 5)))
}

  async function carregarAgendamentosAdmin() {
    const { data, error } = await supabase
      .from('agendamentos')
      .select(`
        *,
        servicos (
          nome,
          preco,
          duracao_minutos
        )
      `)
      .order('data_agendamento', { ascending: true })
      .order('hora_inicio', { ascending: true })

    if (!error && data) {
      setAgendamentos(data)
    }
  }

  async function handleAgendar(e) {
    e.preventDefault()
    setMensagem(null)

    if (
      !clienteNome.trim() ||
      !clienteWhatsapp.trim() ||
      !servicoId ||
      !dataAgendamento ||
      !horaAgendamento
    ) {
      setMensagem({
        tipo: 'erro',
        texto: 'Preencha todos os campos e escolha um horário disponível.',
      })
      return
    }

    if (horariosOcupados.includes(horaAgendamento)) {
      setMensagem({
        tipo: 'erro',
        texto: 'Esse horário já está reservado para a data escolhida.',
      })
      return
    }

    const contatoLimpo = clienteWhatsapp.trim()

    setEnviando(true)
    const { error } = await supabase.from('agendamentos').insert([
      {
        servico_id: servicoId,
        data_agendamento: dataAgendamento,
        hora_inicio: horaAgendamento,
        cliente_nome: clienteNome.trim(),
        cliente_whatsapp: contatoLimpo,
        cliente_telefone: contatoLimpo,
        status: 'confirmado',
      },
    ])
    setEnviando(false)

    if (error) {
      setMensagem({
        tipo: 'erro',
        texto:
          error.message.includes('unique') || error.code === '23505'
            ? 'Esse horário acabou de ser reservado. Escolha outro horário.'
            : `Não foi possível concluir o agendamento: ${error.message}`,
      })
      carregarHorariosOcupados(dataAgendamento)
      return
    }

    setMensagem({
      tipo: 'sucesso',
      texto: `Agendamento confirmado para ${clienteNome.trim()} em ${dataAgendamento} às ${horaAgendamento}!`,
    })
    setClienteNome('')
    setClienteWhatsapp('')
    setHoraAgendamento('')
    carregarHorariosOcupados(dataAgendamento)
    if (usuario) {
      carregarAgendamentosAdmin()
    }
  }

  async function handleLogin(e) {
    e.preventDefault()
    setErroLogin('')
    const { error } = await supabase.auth.signInWithPassword({
      email: emailLogin.trim(),
      password: passwordLogin,
    })
    if (error) {
      setErroLogin('E-mail ou senha inválidos.')
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    setModo('cliente')
  }

  async function handleCriarServico(e) {
    e.preventDefault()
    if (!novoServicoNome.trim() || !novoServicoPreco) return

    const { error } = await supabase.from('servicos').insert([
      {
        nome: novoServicoNome.trim(),
        preco: Number(novoServicoPreco),
        duracao_minutos: Number(novoServicoDuracao) || 60,
      },
    ])

    if (!error) {
      setNovoServicoNome('')
      setNovoServicoPreco('')
      setNovoServicoDuracao('60')
      carregarServicos()
    }
  }

  async function handleAtualizarStatus(id, novoStatus) {
    const { error } = await supabase
      .from('agendamentos')
      .update({ status: novoStatus })
      .eq('id', id)

    if (!error) {
      carregarAgendamentosAdmin()
      carregarHorariosOcupados(dataAgendamento)
    }
  }

  async function handleExcluirAgendamento(id) {
    const { error } = await supabase.from('agendamentos').delete().eq('id', id)
    if (!error) {
      carregarAgendamentosAdmin()
      carregarHorariosOcupados(dataAgendamento)
    }
  }

  const servicoSelecionado = servicos.find((s) => String(s.id) === String(servicoId))

  return (
    <div className="min-h-screen bg-rose-50/60 text-stone-800">
      {/* Cabeçalho */}
      <header className="bg-white border-b border-rose-100 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-stone-900 leading-tight">
                Studio Unhas · Paranaguá
              </h1>
              <p className="text-xs text-stone-500">Agendamento online de serviços</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setModo('cliente')}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition ${
                modo === 'cliente'
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
            >
              Agendar Horário
            </button>
            <button
              type="button"
              onClick={() => setModo('admin')}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5 transition ${
                modo === 'admin'
                  ? 'bg-stone-900 text-white shadow-sm'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              Painel
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {modo === 'cliente' ? (
          <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
            {/* Coluna esquerda: Serviços */}
            <div className="md:col-span-2 space-y-4">
              <div className="bg-white rounded-2xl p-5 border border-rose-100 shadow-sm">
                <h2 className="text-base font-bold text-stone-900 mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-rose-500" />
                  Serviços disponíveis
                </h2>

                {carregando ? (
                  <p className="text-sm text-stone-500">Carregando serviços...</p>
                ) : servicos.length === 0 ? (
                  <p className="text-sm text-stone-500">Nenhum serviço cadastrado ainda.</p>
                ) : (
                  <div className="space-y-2.5">
                    {servicos.map((srv) => {
                      const ativo = String(srv.id) === String(servicoId)
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => setServicoId(String(srv.id))}
                          className={`w-full text-left p-3.5 rounded-xl border transition ${
                            ativo
                              ? 'border-rose-500 bg-rose-50/80 ring-1 ring-rose-500'
                              : 'border-stone-200 hover:border-rose-300 bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm text-stone-900">
                              {srv.nome}
                            </span>
                            <span className="font-bold text-sm text-rose-600">
                              R$ {Number(srv.preco).toFixed(2)}
                            </span>
                          </div>
                          {srv.duracao_minutos && (
                            <p className="text-xs text-stone-500 mt-1">
                              Duração aprox.: {srv.duracao_minutos} min
                            </p>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Coluna direita: Formulário */}
            <div className="md:col-span-3">
              <form
                onSubmit={handleAgendar}
                className="bg-white rounded-2xl p-6 border border-rose-100 shadow-sm space-y-5"
              >
                <div>
                  <h2 className="text-lg font-bold text-stone-900">Reserve seu horário</h2>
                  {servicoSelecionado && (
                    <p className="text-sm text-rose-600 font-medium mt-0.5">
                      Selecionado: {servicoSelecionado.nome} — R${' '}
                      {Number(servicoSelecionado.preco).toFixed(2)}
                    </p>
                  )}
                </div>

                {mensagem && (
                  <div
                    className={`p-3.5 rounded-xl text-sm flex items-start gap-2.5 ${
                      mensagem.tipo === 'sucesso'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-red-50 text-red-800 border border-red-200'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{mensagem.texto}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-rose-500" />
                      Nome da cliente
                    </label>
                    <input
                      type="text"
                      required
                      value={clienteNome}
                      onChange={(e) => setClienteNome(e.target.value)}
                      placeholder="Ex.: Ana Souza"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-rose-500" />
                      WhatsApp / Telefone
                    </label>
                    <input
                      type="tel"
                      required
                      value={clienteWhatsapp}
                      onChange={(e) => setClienteWhatsapp(e.target.value)}
                      placeholder="(41) 99999-9999"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-rose-500" />
                    Data desejada
                  </label>
                  <input
                    type="date"
                    required
                    value={dataAgendamento}
                    onChange={(e) => {
                      setDataAgendamento(e.target.value)
                      setHoraAgendamento('')
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-2 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-rose-500" />
                    Horários disponíveis
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {HORARIOS_DISPONIVEIS.map((hora) => {
                      const ocupado = horariosOcupados.includes(hora)
                      const escolhida = horaAgendamento === hora
                      return (
                        <button
                          key={hora}
                          type="button"
                          disabled={ocupado}
                          onClick={() => setHoraAgendamento(hora)}
                          className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                            ocupado
                              ? 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed line-through'
                              : escolhida
                              ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
                              : 'bg-white text-stone-700 border-stone-200 hover:border-rose-400'
                          }`}
                        >
                          {hora}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={enviando}
                  className="w-full py-3 px-4 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-60 text-white font-semibold text-sm shadow-sm transition cursor-pointer"
                >
                  {enviando ? 'Confirmando agendamento...' : 'Confirmar Agendamento'}
                </button>
              </form>
            </div>
          </div>
        ) : !usuario ? (
          /* Login do Painel */
          <div className="max-w-md mx-auto bg-white rounded-2xl p-6 border border-rose-100 shadow-sm">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-10 h-10 rounded-full bg-stone-900 text-white flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-stone-900">Acesso Administrativo</h2>
                <p className="text-xs text-stone-500">Gerencie agendamentos e serviços</p>
              </div>
            </div>

            {erroLogin && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-xs border border-red-200">
                {erroLogin}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  E-mail
                </label>
                <input
                  type="email"
                  required
                  value={emailLogin}
                  onChange={(e) => setEmailLogin(e.target.value)}
                  placeholder="admin@exemplo.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-stone-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Senha
                </label>
                <input
                  type="password"
                  required
                  value={passwordLogin}
                  onChange={(e) => setPasswordLogin(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-stone-800"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-semibold transition cursor-pointer"
              >
                Entrar
              </button>
            </form>
          </div>
        ) : (
          /* Painel Administrativo Autenticado */
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-5 border border-rose-100 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-stone-900">Agenda de Horários</h2>
                <p className="text-xs text-stone-500">Sessão ativa: {usuario.email}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sair
              </button>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-rose-100 shadow-sm overflow-x-auto">
              {agendamentos.length === 0 ? (
                <p className="text-sm text-stone-500">Nenhum agendamento registrado até o momento.</p>
              ) : (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 text-xs text-stone-500">
                      <th className="py-2.5 pr-3">Data e Hora</th>
                      <th className="py-2.5 px-3">Cliente</th>
                      <th className="py-2.5 px-3">Serviço</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 pl-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {agendamentos.map((cita) => (
                      <tr key={cita.id}>
                        <td className="py-3 pr-3 whitespace-nowrap font-medium">
                          {cita.data_agendamento} · {cita.hora_inicio?.slice(0, 5)}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-stone-900">{cita.cliente_nome}</div>
                          <div className="text-xs text-stone-500">
                            {cita.cliente_whatsapp || cita.cliente_telefone}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          {cita.servicos?.nome || `Serviço #${cita.servico_id}`}
                        </td>
                        <td className="py-3 px-3">
                          <select
                            value={cita.status || 'confirmado'}
                            onChange={(e) => handleAtualizarStatus(cita.id, e.target.value)}
                            className="px-2.5 py-1 rounded-lg border border-stone-300 text-xs bg-white"
                          >
                            <option value="confirmado">Confirmado</option>
                            <option value="concluido">Concluído</option>
                            <option value="cancelado">Cancelado</option>
                          </select>
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleExcluirAgendamento(cita.id)}
                            title="Excluir agendamento"
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <form
              onSubmit={handleCriarServico}
              className="bg-white rounded-2xl p-5 border border-rose-100 shadow-sm space-y-4"
            >
              <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-rose-500" />
                Adicionar novo serviço
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={novoServicoNome}
                  onChange={(e) => setNovoServicoNome(e.target.value)}
                  placeholder="Nome (ex.: Banho de gel)"
                  className="px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  required
                  value={novoServicoPreco}
                  onChange={(e) => setNovoServicoPreco(e.target.value)}
                  placeholder="Preço em R$ (ex.: 90)"
                  className="px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="15"
                    step="15"
                    value={novoServicoDuracao}
                    onChange={(e) => setNovoServicoDuracao(e.target.value)}
                    placeholder="Minutos"
                    className="w-24 px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                  <button
                    type="submit"
                    className="flex-1 py-2 px-4 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold transition cursor-pointer"
                  >
                    Salvar
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  )
}