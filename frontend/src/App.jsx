import { useEffect, useState } from 'react'
import './App.css'
import { recomendarPorTexto, obterCapa, consultasDemo, MODO_DEMO } from './api'

const HUMORES = ['Todos', 'Animado', 'Alegre', 'Intenso', 'Calmo']

// Usadas só se o demo.json não carregar
const SUGESTOES_PADRAO = ['energetic dance music', 'calm acoustic songs', 'sad piano songs']

function Icon({ name, size = 20 }) {
  const paths = {
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    play: <path d="m9 7 8 5-8 5V7Z" fill="currentColor" stroke="none" />,
    close: <><path d="M6 6l12 12" /><path d="M18 6 6 18" /></>,
    heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.7-7.5 1.1-1.1a5.5 5.5 0 0 0 0-7.8Z" />,
    headphones: <><path d="M4 14v-2a8 8 0 0 1 16 0v2" /><path d="M18 19h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3v4a3 3 0 0 1-3 3ZM6 19h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H4v4a3 3 0 0 0 3 3Z" /></>,
    sparkle: <><path d="m12 3 1.2 3.8L17 8l-3.8 1.2L12 13l-1.2-3.8L7 8l3.8-1.2L12 3Z" /><path d="m5 14 .8 2.2L8 17l-2.2.8L5 20l-.8-2.2L2 17l2.2-.8L5 14Z" /></>,
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

function Capa({ imagem, musica, onErro }) {
  if (imagem) {
    return <img className="cover-img" src={imagem} alt={`Capa de ${musica.titulo}`} loading="lazy" onError={onErro} />
  }
  return (
    <div className="cover-fallback" aria-hidden="true">
      <span>{musica.capa || musica.titulo.charAt(0)}</span>
    </div>
  )
}

function CardMusica({ musica, favorita, onFavoritar }) {
  const [tocando, setTocando] = useState(false)
  const [imagem, setImagem] = useState(musica.capa_url || null)

  // Mantém a lógica original: se não veio capa, pede ao servidor
  useEffect(() => {
    let ativo = true
    if (musica.spotify_id && !musica.capa_url) {
      obterCapa(musica.spotify_id)
        .then((url) => ativo && setImagem(url))
        .catch(() => {})
    }
    return () => { ativo = false }
  }, [musica.spotify_id, musica.capa_url])

  const podeTocar = Boolean(musica.spotify_id)

  return (
    <article className="track-card">
      <div className="art-wrap" onClick={podeTocar ? () => setTocando((t) => !t) : undefined}>
        <Capa imagem={imagem} musica={musica} onErro={() => setImagem(null)} />
        <span className="art-grain" />
        {podeTocar && (
          <button
            className={`play-button ${tocando ? 'is-on' : ''}`}
            aria-label={tocando ? `Fechar player de ${musica.titulo}` : `Ouvir ${musica.titulo}`}
          >
            <Icon name={tocando ? 'close' : 'play'} size={tocando ? 20 : 25} />
          </button>
        )}
      </div>

      {tocando && (
        <iframe
          className="spotify-embed"
          title={`${musica.titulo} no Spotify`}
          src={`https://open.spotify.com/embed/track/${musica.spotify_id}`}
          width="100%"
          height="80"
          allow="encrypted-media"
          loading="lazy"
        />
      )}

      <div className="track-copy">
        <div>
          <h3>{musica.titulo}</h3>
          <p>{musica.artista}</p>
        </div>
        <button
          className={`heart-button ${favorita ? 'is-favorite' : ''}`}
          aria-label={favorita ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          onClick={() => onFavoritar(musica)}
        >
          <Icon name="heart" size={18} />
        </button>
      </div>

      <div className="track-meta">
        <span>{musica.genero}</span>
        <span>{musica.humor}</span>
      </div>

      {!podeTocar && musica.link && (
        <a className="link-spotify" href={musica.link} target="_blank" rel="noreferrer">
          Abrir no Spotify
        </a>
      )}
    </article>
  )
}

function App() {
  const [texto, setTexto] = useState('')
  const [humor, setHumor] = useState('Todos')
  const [favoritas, setFavoritas] = useState([]) // lista de músicas (objetos)
  const [resultados, setResultados] = useState([])
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [jaBuscou, setJaBuscou] = useState(false)
  const [sugestoes, setSugestoes] = useState([])
  const [aviso, setAviso] = useState('')

  // Consultas de exemplo (vêm do demo.json)
  useEffect(() => {
    consultasDemo().then(setSugestoes).catch(() => {})
  }, [])

  // Aceita uma frase pronta (clique num exemplo) ou usa o que está no campo
  async function aoBuscar(fraseExtra) {
    const frase = (typeof fraseExtra === 'string' ? fraseExtra : texto).trim()
    if (frase.length < 2) return
    setTexto(frase)

    setCarregando(true)
    setErro('')
    try {
      const dados = await recomendarPorTexto(frase, 30)
      const usada = dados.consultaUsada
      setAviso(
        usada && usada !== frase.toLowerCase()
          ? `Não há resultados pré-calculados para “${frase}”. Mostrando a consulta mais próxima: “${usada}”.`
          : ''
      )
      setResultados(dados.map((m) => ({ ...m, id: `${m.titulo}|${m.artista}` })))
    } catch {
      setAviso('')
      setErro('Não foi possível falar com a API. Ela está rodando?')
      setResultados([])
    } finally {
      setCarregando(false)
      setJaBuscou(true)
    }
  }

  function enviar(event) {
    event.preventDefault()
    aoBuscar()
  }

  // Os chips de humor filtram o que a API já devolveu
  const musicasFiltradas = resultados.filter((m) => humor === 'Todos' || m.humor === humor)

  function alternarFavorita(musica) {
    if (favoritas.some((f) => f.id === musica.id)) {
      setFavoritas(favoritas.filter((f) => f.id !== musica.id))
    } else {
      setFavoritas([...favoritas, musica])
    }
  }

  const idsFavoritas = favoritas.map((f) => f.id)
  // Na demonstração os exemplos são o caminho garantido: mostra todos
  const chipsExemplo = sugestoes.length ? sugestoes : SUGESTOES_PADRAO

  const renderCard = (m) => (
    <CardMusica key={m.id} musica={m} favorita={idsFavoritas.includes(m.id)} onFavoritar={alternarFavorita} />
  )

  let conteudo
  if (carregando) {
    conteudo = <p className="status">Buscando recomendações…</p>
  } else if (erro) {
    conteudo = <p className="status status-error">{erro}</p>
  } else if (musicasFiltradas.length === 0) {
    conteudo = (
      <p className="status">
        {resultados.length > 0
          ? `Nenhuma música com o humor “${humor}” nesta busca. Escolha outro humor ou “Todos”.`
          : MODO_DEMO
            ? 'Não encontrei nada parecido na demonstração. Tente o nome de uma banda, palavras como rock, pop, piano, dance, sad, calm, love, ou clique num exemplo.'
            : 'Nenhuma música encontrada. Tente outra busca.'}
      </p>
    )
  } else {
    conteudo = <div className="track-grid">{musicasFiltradas.map(renderCard)}</div>
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#" aria-label="VYBE início">
          <span className="brand-mark"><i /><i /><i /></span>
          <span>VYBE</span>
        </a>
        <nav aria-label="Navegação principal">
          <a className="active" href="#descobrir">Descobrir</a>
          <a href="#favoritos">Favoritos{favoritas.length > 0 && ` (${favoritas.length})`}</a>
        </nav>
        <button className="profile-button" aria-label="Abrir perfil">
          <span>V</span>
          <i />
        </button>
      </header>

      <main>
        <section className="hero" id="descobrir">
          <div className="hero-aura aura-one" />
          <div className="hero-aura aura-two" />
          <div className="eyebrow"><Icon name="sparkle" size={15} /> Descubra seu próximo som</div>
          <h1>O que você quer<br /><em>ouvir agora?</em></h1>
          <p className="hero-intro">Descreva o clima, o momento ou a sensação.<br />A gente encontra a trilha sonora perfeita para você.</p>
          <form className="search-box" onSubmit={enviar}>
            <Icon name="search" size={22} />
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              aria-label="Descreva o que quer ouvir"
              placeholder="Ex.: energetic dance music, calm acoustic songs..."
            />
            <button type="submit" aria-label="Buscar recomendações" disabled={carregando}>
              <Icon name="arrow" size={22} />
            </button>
          </form>
          <div className="suggestions">
            <span>{MODO_DEMO ? 'Exemplos' : 'Experimente'}</span>
            {chipsExemplo.map((s) => (
              <button key={s} onClick={() => aoBuscar(s)}>{s}</button>
            ))}
          </div>
          <p className="hint">
            Funciona melhor em inglês.
            {MODO_DEMO &&
              ' Sem o servidor ligado, a busca usa a consulta pré-calculada mais próxima. Você também pode digitar o nome de uma banda ou clicar num exemplo.'}
          </p>
        </section>

        <section className="genre-section">
          <div className="section-heading compact">
            <div>
              <span className="section-kicker">Ou escolha um caminho</span>
              <h2>Explore por humor</h2>
            </div>
          </div>
          <div className="genre-list">
            {HUMORES.map((h) => (
              <button key={h} className={h === humor ? 'active' : ''} onClick={() => setHumor(h)}>
                {h}
              </button>
            ))}
          </div>
        </section>

        <section className="recommendations" id="recomendacoes" aria-live="polite">
          <div className="section-heading">
            <div>
              <span className="section-kicker">Feito para o seu momento</span>
              <h2>Recomendações para você</h2>
            </div>
            <p>Uma seleção baseada no que você descreveu.</p>
          </div>
          {!jaBuscou && !carregando ? (
            <p className="status">Digite algo e clique na seta para buscar.</p>
          ) : (
            <>
              {aviso && !carregando && <p className="status aviso">{aviso}</p>}
              {conteudo}
            </>
          )}
        </section>

        <section className="recommendations" id="favoritos">
          <div className="section-heading">
            <div>
              <span className="section-kicker">Guardadas por você</span>
              <h2>Sua playlist ({favoritas.length})</h2>
            </div>
          </div>
          {favoritas.length === 0 ? (
            <p className="status">Clique no coração das músicas para montar sua playlist.</p>
          ) : (
            <div className="track-grid">{favoritas.map(renderCard)}</div>
          )}
        </section>
      </main>

      <footer>
        <a className="brand footer-brand" href="#"><span className="brand-mark"><i /><i /><i /></span><span>VYBE</span></a>
        <p><Icon name="headphones" size={17} /> Projeto de recomendação de músicas · feito com React</p>
        <span>© 2026 VYBE</span>
      </footer>
    </div>
  )
}

export default App