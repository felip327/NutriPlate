import { useEffect, useState } from 'react'
import { Camera, MapPin, Clock3, LogOut, Plus, Utensils, Image as ImageIcon, RefreshCw, X } from 'lucide-react'
import { Camera as CapacitorCamera, CameraResultType, CameraSource } from '@capacitor/camera'
import { Geolocation } from '@capacitor/geolocation'
import { LocalNotifications } from '@capacitor/local-notifications'
import { Capacitor } from '@capacitor/core'
import { supabase, isSupabaseConfigured } from './lib/supabase'

const BUCKET = 'pratos-nutriciao'
const TABLE = 'refeicoes_diario'

function Auth({ onLogged }) {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(e) {
    e.preventDefault()
    if (!isSupabaseConfigured) return setMessage('Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env.')
    setBusy(true); setMessage('')
    const result = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password })
    setBusy(false)
    if (result.error) setMessage(result.error.message)
    else if (result.data.session) onLogged(result.data.session.user)
    else setMessage('Cadastro realizado! Verifique seu e-mail para confirmar a conta.')
  }

  return <main className="auth-wrap">
    <section className="auth-card">
      <div className="brand-mark"><Utensils size={25}/></div>
      <p className="eyebrow">ALUNO #06 · SENAI</p>
      <h1>NutriPlate <span>Log</span></h1>
      <p className="muted">Seu diário fotográfico de refeições.</p>
      <div className="tabs">
        <button className={mode==='login'?'active':''} onClick={()=>{setMode('login');setMessage('')}}>Entrar</button>
        <button className={mode==='signup'?'active':''} onClick={()=>{setMode('signup');setMessage('')}}>Criar conta</button>
      </div>
      <form onSubmit={submit}>
        <label>E-mail</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="seu@email.com" required />
        <label>Senha</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Mínimo de 6 caracteres" minLength="6" required />
        <button className="primary full" disabled={busy}>{busy?'Aguarde...':mode==='login'?'Entrar':'Cadastrar'}</button>
      </form>
      {message && <p className="notice">{message}</p>}
      {!isSupabaseConfigured && <p className="setup-hint">Antes de usar, configure o arquivo <b>.env</b> com as chaves do seu projeto Supabase.</p>}
    </section>
  </main>
}

function App() {
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)
  const [meals, setMeals] = useState([])
  const [photo, setPhoto] = useState(null)
  const [coords, setCoords] = useState(null)
  const [place, setPlace] = useState('Casa')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!isSupabaseConfigured) { setChecking(false); return }
    supabase.auth.getSession().then(({data}) => { setUser(data.session?.user ?? null); setChecking(false) })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null))
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => { if (user) loadMeals() }, [user])

  async function loadMeals() {
    const { data, error } = await supabase.from(TABLE).select('*').order('created_at', { ascending: false })
    if (error) setMessage(`Erro ao carregar histórico: ${error.message}`)
    else setMeals(data || [])
  }

  async function takePhoto(source = CameraSource.Camera) {
    try {
      const image = await CapacitorCamera.getPhoto({
        quality: 80, allowEditing: false, resultType: CameraResultType.DataUrl,
        source, width: 1600
      })
      setPhoto(image.dataUrl)
      setMessage('')
    } catch (e) {
      if (e?.message) setMessage(`Não foi possível obter a foto: ${e.message}`)
    }
  }

  async function getLocation() {
    try {
      const permission = await Geolocation.requestPermissions()
      if (permission.location === 'denied') throw new Error('Permissão de localização negada.')
      const position = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 })
      setCoords({ latitude: position.coords.latitude, longitude: position.coords.longitude })
      setMessage('Localização obtida com sucesso.')
    } catch (e) { setMessage(e.message || 'Não foi possível obter a localização.') }
  }

  async function scheduleHydration() {
    try {
      if (Capacitor.isNativePlatform()) {
        const permission = await LocalNotifications.requestPermissions()
        if (permission.display === 'granted') {
          await LocalNotifications.schedule({ notifications: [{
            id: Math.floor(Date.now() % 2147483647),
            title: 'Hora de se hidratar! 💧',
            body: 'Já faz 30 minutos que você registrou uma refeição. Beba água!',
            schedule: { at: new Date(Date.now() + 30 * 60 * 1000) }
          }] })
        }
      } else {
        setMessage('Lembrete local disponível no APK Android. No navegador, as notificações podem não ser suportadas.')
      }
    } catch (e) { setMessage(`Não foi possível agendar o lembrete: ${e.message}`) }
  }

  async function saveMeal(e) {
    e.preventDefault()
    if (!photo) return setMessage('Tire ou escolha uma foto da refeição.')
    if (!coords) return setMessage('Obtenha a localização GPS antes de salvar.')
    if (!isSupabaseConfigured) return setMessage('Configure o Supabase no arquivo .env.')
    setBusy(true); setMessage('')
    try {
      const blob = await (await fetch(photo)).blob()
      const filePath = `${user.id}/${Date.now()}.jpg`
      const { error: uploadError } = await supabase.storage.from(BUCKET).upload(filePath, blob, { contentType: 'image/jpeg', upsert: false })
      if (uploadError) throw uploadError
      const { data: publicData } = supabase.storage.from(BUCKET).getPublicUrl(filePath)
      const { error: insertError } = await supabase.from(TABLE).insert({
        user_id: user.id,
        descricao: description.trim() || null,
        local: place,
        latitude: coords.latitude,
        longitude: coords.longitude,
        foto_url: publicData.publicUrl
      })
      if (insertError) throw insertError
      await scheduleHydration()
      setPhoto(null); setCoords(null); setDescription('')
      await loadMeals()
      setMessage('Refeição registrada com sucesso! Lembrete de hidratação solicitado.')
    } catch (e) {
      setMessage(`Erro ao salvar refeição: ${e.message}`)
    } finally { setBusy(false) }
  }

  async function deleteMeal(meal) {
    if (!confirm('Deseja excluir este registro?')) return
    const { error } = await supabase.from(TABLE).delete().eq('id', meal.id)
    if (error) setMessage(`Erro ao excluir: ${error.message}`)
    else { setMeals(current => current.filter(m => m.id !== meal.id)); setMessage('Registro excluído.') }
  }

  async function signOut() { await supabase.auth.signOut(); setMeals([]) }

  if (checking) return <div className="loading">Carregando...</div>
  if (!user) return <Auth onLogged={setUser}/>
  return <div className="app-shell">
    <header className="topbar">
      <div><p className="eyebrow">ALUNO #06 · NUTRIPLATE LOG</p><h1>Diário de refeições</h1></div>
      <button className="icon-button" onClick={signOut} title="Sair"><LogOut size={19}/></button>
    </header>
    <main className="content">
      <section className="welcome"><div><p className="muted">Olá! Registre sua refeição.</p><h2>O que você comeu hoje?</h2></div><span className="plate">🥗</span></section>
      <form className="panel" onSubmit={saveMeal}>
        <div className="section-heading"><div><span className="step">01</span><h3>Nova refeição</h3></div><span className="small-tag">REGISTRO</span></div>
        <label>Descrição da refeição</label>
        <input value={description} onChange={e=>setDescription(e.target.value)} placeholder="Ex.: Arroz, feijão, frango e salada" />
        <label>Onde você está?</label>
        <select value={place} onChange={e=>setPlace(e.target.value)}><option>Casa</option><option>Restaurante</option><option>Trabalho</option><option>Outro</option></select>
        <div className="photo-box">
          {photo ? <div className="preview-wrap"><img src={photo} alt="Prévia da refeição"/><button type="button" className="remove-photo" onClick={()=>setPhoto(null)}><X size={16}/></button></div> :
            <div className="photo-placeholder"><Camera size={30}/><b>Nenhuma foto selecionada</b><span>Registre sua refeição para adicionar ao diário</span></div>}
          <div className="photo-actions">
            <button type="button" className="secondary" onClick={()=>takePhoto(CameraSource.Camera)}><Camera size={17}/> Tirar foto</button>
            <button type="button" className="secondary" onClick={()=>takePhoto(CameraSource.Photos)}><ImageIcon size={17}/> Galeria</button>
          </div>
        </div>
        <div className="gps-row">
          <div className="gps-icon"><MapPin size={20}/></div>
          <div className="gps-copy"><b>Localização GPS</b><span>{coords ? `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}` : 'Aguardando localização'}</span></div>
          <button type="button" className="gps-button" onClick={getLocation}><MapPin size={15}/> {coords?'Atualizar':'Obter GPS'}</button>
        </div>
        <button className="primary full save" disabled={busy}>{busy?'Salvando...':<><Plus size={18}/> Salvar refeição</>}</button>
      </form>
      {message && <div className="notice">{message}</div>}
      <section className="history">
        <div className="history-title"><div><p className="eyebrow">SEU ACOMPANHAMENTO</p><h2>Histórico de refeições</h2></div><button className="refresh" onClick={loadMeals}><RefreshCw size={17}/></button></div>
        {meals.length === 0 ? <div className="empty"><Utensils size={26}/><b>Nenhuma refeição registrada</b><span>Suas refeições aparecerão aqui depois de salvas.</span></div> :
          <div className="meal-list">{meals.map(meal=><article className="meal-card" key={meal.id}>
            {meal.foto_url ? <img src={meal.foto_url} alt="Refeição"/> : <div className="meal-no-image">🥗</div>}
            <div className="meal-info"><b>{meal.descricao || 'Refeição'}</b><span>{meal.local || 'Local não informado'}</span><small><Clock3 size={12}/> {meal.created_at ? new Date(meal.created_at).toLocaleString('pt-BR') : ''}</small></div>
            <button className="delete" onClick={()=>deleteMeal(meal)} title="Excluir"><X size={16}/></button>
          </article>)}</div>}
      </section>
    </main>
    <footer>NutriPlate Log · SENAI · Tecnologia a favor da saúde</footer>
  </div>
}

export default App