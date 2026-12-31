import { useCallback, useEffect, useRef, useState } from 'react'
import api from '../services/api'
import { useApp } from '../context/AppContext'
import { isSupportRequest, SUPPORT_REPLY } from '../constants/contact'
import { getErrorMessage } from '../utils/errorMessages'

const HISTORY_SENT = 20

let nextId = 1

const toBubbles = saved => (Array.isArray(saved) ? saved : []).map(m => ({
  id: nextId++, role: m.role, content: m.content, ...(m.action ? { action: m.action } : {}),
  ...(m.role === 'assistant' ? { serverId: m.id, rating: m.rating ?? 0 } : {}),
}))

export default function useChat() {
  const { currentUser } = useApp()
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const [enabled, setEnabled] = useState(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [conversations, setConversations] = useState([])
  const [activeId, setActiveIdState] = useState(null)
  const messagesRef = useRef([])
  const activeIdRef = useRef(null)
  const mounted = useRef(true)
  const generation = useRef(0)
  const streams = useRef(new Set())
  const [briefLoading, setBriefLoading] = useState(false)

  const storageKey = `internyay_chat_active_${currentUser?.id ?? 'guest'}`
  const remember = value => { try { sessionStorage.setItem(storageKey, value == null ? 'new' : String(value)) } catch {} }
  const recall = () => { try { return sessionStorage.getItem(storageKey) } catch { return null } }

  useEffect(() => {
    mounted.current = true
    const open = streams.current
    return () => {
      mounted.current = false
      open.forEach(c => c.abort())
    }
  }, [])

  useEffect(() => { messagesRef.current = messages }, [messages])

  const setActive = useCallback(id => {
    activeIdRef.current = id
    setActiveIdState(id)
    remember(id)
  }, [storageKey])

  const loadStatus = useCallback(async () => {
    try {
      const status = await api.chat.status()
      if (mounted.current) setEnabled(!!status?.enabled)
    } catch {
      if (mounted.current) setEnabled(false)
    }
  }, [])

  const refreshList = useCallback(async () => {
    try {
      const list = await api.chat.conversations()
      if (mounted.current) setConversations(Array.isArray(list) ? list : [])
    } catch {}
  }, [])

  const historyLoaded = useRef(false)
  const loadHistory = useCallback(async () => {
    if (historyLoaded.current) return
    historyLoaded.current = true
    setHistoryLoading(true)
    setHistoryError('')
    const myGeneration = generation.current
    try {
      const list = await api.chat.conversations()
      if (!mounted.current) return
      const chats = Array.isArray(list) ? list : []
      setConversations(chats)
      if (generation.current !== myGeneration || messagesRef.current.length > 0) return

      const saved = recall()
      if (saved === 'new') return
      const target = chats.find(c => String(c.id) === saved) || chats[0]
      if (!target) return
      const detail = await api.chat.conversation(target.id)
      if (!mounted.current || generation.current !== myGeneration || messagesRef.current.length > 0) return
      setMessages(toBubbles(detail?.messages))
      setActive(target.id)
    } catch {
      historyLoaded.current = false
    } finally {
      if (mounted.current) setHistoryLoading(false)
    }
  }, [setActive, storageKey])

  const send = useCallback(async (text) => {
    const question = String(text || '').trim()
    if (!question || loading) return

    const history = messagesRef.current
      .filter(m => !m.error && !m.local && !m.streaming)
      .slice(-HISTORY_SENT)
      .map(m => ({ role: m.role, content: m.content }))

    const asked = { id: nextId++, role: 'user', content: question }
    const myGeneration = generation.current

    if (isSupportRequest(question)) {
      setMessages(prev => [...prev, asked,
        { id: nextId++, role: 'assistant', content: SUPPORT_REPLY, action: 'contact' }])
      api.chat.addToHistory([
        { role: 'user', content: question },
        { role: 'assistant', content: SUPPORT_REPLY, action: 'contact' },
      ], activeIdRef.current).then(res => {
        if (!mounted.current) return
        if (generation.current === myGeneration && res?.conversationId) setActive(res.conversationId)
        refreshList()
      }).catch(() => { })
      return
    }

    const botId = nextId++
    setMessages(prev => [...prev, asked, { id: botId, role: 'assistant', content: '', streaming: true, status: '' }])
    setLoading(true)

    const live = patch => {
      if (!mounted.current || generation.current !== myGeneration) return
      setMessages(prev => prev.map(m => (m.id === botId ? { ...m, ...(typeof patch === 'function' ? patch(m) : patch) } : m)))
    }

    const controller = new AbortController()
    streams.current.add(controller)

    const onEvent = (event, data) => {
      if (event === 'status') {
        live({ status: data.text })
      } else if (event === 'delta') {
        live(m => ({ content: m.content + data.text, status: '' }))
      } else if (event === 'reset') {
        live({ content: '' })
      } else if (event === 'action') {
        if (data.type === 'contact') live({ action: 'contact' })
        else if (data.type === 'confirm') live({ card: { ...data, state: 'pending' } })
      } else if (event === 'done') {
        if (!mounted.current) return
        refreshList()
        if (generation.current !== myGeneration) return
        if (data.conversationId && data.conversationId !== activeIdRef.current) setActive(data.conversationId)
        live({
          content: data.reply, streaming: false, status: '', rating: 0,
          ...(data.messageId ? { serverId: data.messageId } : {}),
          ...(data.action ? { action: data.action } : {}),
        })
      } else if (event === 'error') {
        live({ content: data.message || 'Something went wrong. Please try again.', error: true, streaming: false, status: '', card: undefined })
      }
    }

    try {
      await api.chat.stream([...history, { role: 'user', content: question }], activeIdRef.current, onEvent, controller.signal)
    } catch (err) {
      live({ content: getErrorMessage(err, 'Something went wrong. Please try again.'), error: true, streaming: false, status: '', card: undefined })
    } finally {
      streams.current.delete(controller)
      if (mounted.current && generation.current === myGeneration) setLoading(false)
    }
  }, [loading, refreshList, setActive])

  const rate = useCallback(async (id, rating) => {
    const target = messagesRef.current.find(m => m.id === id)
    if (!target?.serverId) return
    const before = target.rating ?? 0
    const next = before === rating ? 0 : rating
    setMessages(prev => prev.map(m => (m.id === id ? { ...m, rating: next } : m)))
    try {
      await api.chat.feedback(target.serverId, next)
    } catch {
      if (mounted.current) setMessages(prev => prev.map(m => (m.id === id ? { ...m, rating: before } : m)))
    }
  }, [])

  const patchCard = useCallback((id, patch) => {
    if (!mounted.current) return
    setMessages(prev => prev.map(m => (m.id === id && m.card ? { ...m, card: { ...m.card, ...patch } } : m)))
  }, [])

  const confirmCard = useCallback(async id => {
    const target = messagesRef.current.find(m => m.id === id)
    if (!target?.card || target.card.state !== 'pending') return
    patchCard(id, { state: 'working' })
    try {
      const res = await api.chat.confirmAction(target.card.id)
      patchCard(id, { state: 'done', result: res?.message || 'Done.' })
    } catch (err) {
      patchCard(id, { state: 'error', result: getErrorMessage(err, 'Could not apply the change. Please ask again.') })
    }
  }, [patchCard])

  const cancelCard = useCallback(id => {
    const target = messagesRef.current.find(m => m.id === id)
    if (!target?.card || target.card.state !== 'pending') return
    patchCard(id, { state: 'cancelled' })
    api.chat.cancelAction(target.card.id).catch(() => { })
  }, [patchCard])

  const showBrief = useCallback(async () => {
    if (briefLoading) return
    setBriefLoading(true)
    try {
      const data = await api.chat.brief()
      if (mounted.current) setMessages(prev => [...prev, { id: nextId++, role: 'assistant', local: true, content: '', brief: data }])
    } catch (err) {
      if (mounted.current) {
        setMessages(prev => [...prev, {
          id: nextId++, role: 'assistant', local: true, error: true,
          content: getErrorMessage(err, 'Could not load your daily brief. Please try again.'),
        }])
      }
    } finally {
      if (mounted.current) setBriefLoading(false)
    }
  }, [briefLoading])

  const retry = useCallback(id => {
    if (loading) return
    const list = messagesRef.current
    const at = list.findIndex(m => m.id === id)
    if (at < 0 || !list[at].error) return

    if (list[at].local) {
      const next = list.filter(m => m.id !== id)
      messagesRef.current = next
      setMessages(next)
      showBrief()
      return
    }

    const asked = list[at - 1]
    if (!asked || asked.role !== 'user') return
    const next = list.filter((_, k) => k !== at && k !== at - 1)
    messagesRef.current = next
    setMessages(next)
    send(asked.content)
  }, [loading, send, showBrief])

  const newChat = useCallback(() => {
    generation.current += 1
    setMessages([])
    setLoading(false)
    setHistoryError('')
    setActive(null)
  }, [setActive])

  const openConversation = useCallback(async id => {
    if (id === activeIdRef.current && messagesRef.current.length > 0) return true
    generation.current += 1
    const myGeneration = generation.current
    setLoading(false)
    setHistoryLoading(true)
    setHistoryError('')
    try {
      const detail = await api.chat.conversation(id)
      if (!mounted.current || generation.current !== myGeneration) return false
      setMessages(toBubbles(detail?.messages))
      setActive(id)
      return true
    } catch (err) {
      if (mounted.current && generation.current === myGeneration) {
        setHistoryError(getErrorMessage(err, 'Could not open that chat. Please try again.'))
        refreshList()
      }
      return false
    } finally {
      if (mounted.current && generation.current === myGeneration) setHistoryLoading(false)
    }
  }, [refreshList, setActive])

  const removeConversation = useCallback(async id => {
    try {
      await api.chat.deleteConversation(id)
    } catch (err) {
      setHistoryError(getErrorMessage(err, 'Could not delete the chat. Please try again.'))
      return false
    }
    if (!mounted.current) return true
    setConversations(list => list.filter(c => c.id !== id))
    if (id === activeIdRef.current) newChat()
    return true
  }, [newChat])

  const removeAllConversations = useCallback(async () => {
    try {
      await api.chat.clearAll()
    } catch (err) {
      setHistoryError(getErrorMessage(err, 'Could not delete the chats. Please try again.'))
      return false
    }
    if (!mounted.current) return true
    setConversations([])
    newChat()
    return true
  }, [newChat])

  return {
    messages, loading, historyLoading, historyError, enabled, conversations, activeId,
    loadStatus, loadHistory, send, newChat, openConversation, removeConversation, removeAllConversations,
    rate, confirmCard, cancelCard, showBrief, briefLoading, retry,
  }
}
