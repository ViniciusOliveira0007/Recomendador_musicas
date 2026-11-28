import { useEffect, useState } from 'react'
import './App.css'
import { recomendarPorTexto, obterCapa, consultasDemo, MODO_DEMO } from './api'

const HUMORES = ['Todos', 'Animado', 'Alegre', 'Intenso', 'Calmo']

function Cabecalho() {
  return (
    <header className="cabecalho">
      <h1>🎵 MusicMatch</h1>
      <nav>
        <a href="#busca">Buscar</a>
        <a href="#recomendacoes">Recomendações</a>
        <a href="#favoritas">Favoritas</a>
      </nav>
    </header>
  )
}

function Busca({ texto, setTexto, aoBuscar, carregando, humor, setHumor, sugestoes }) {
  return (
    <section id="busca" className="busca">
      <h2>O que você quer ouvir hoje?</h2>
      <p>Descreva o tipo de música que procura (funciona melhor em inglês).</p>

      <input
        type="text"
        placeholder="Ex.: energetic dance music, calm acoustic songs..."
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && aoBuscar()}
      />

      <button className="chip ativo" onClick={aoBuscar} disabled={carregando}>
        {carregando ? 'Buscando...' : 'Buscar'}
      </button>

      {sugestoes.length > 0 && (
        <>
          <p>Exemplos de busca (sem o servidor ligado, a busca usa a consulta pré-calculada mais próxima):</p>
          <div className="chips">
            {sugestoes.map((s) => (
              <button key={s} className="chip" onClick={() => aoBuscar(s)}>
                {s}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="chips">
        {HUMORES.map((h) => (
          <button
            key={h}
            className={h === humor ? 'chip ativo' : 'chip'}
            onClick={() => setHumor(h)}
          >
            {h}
          </button>
        ))}
      </div>
    </section>
  )
}

function CardMusica({ musica, favorita, onFavoritar }) {
  const [tocando, setTocando] = useState(false)
  const [imagem, setImagem] = useState(musica.capa_url || null)

  useEffect(() => {
    let ativo = true
    if (musica.spotify_id && !musica.capa_url) {
      obterCapa(musica.spotify_id)
        .then((url) => ativo && setImagem(url))
        .catch(() => {})
    }
    return () => { ativo = false }
  }, [musica.spotify_id, musica.capa_url])

  return (
    <article className="card">
      <div className="capa">
        {imagem ? <img src={imagem} alt={`Capa de ${musica.titulo}`} /> : musica.capa}
      </div>

      <h3>{musica.titulo}</h3>
      <p className="artista">{musica.artista}</p>
      <div className="tags">
        <span>{musica.genero}</span>
        <span>{musica.humor}</span>
      </div>

      {musica.spotify_id ? (
        tocando ? (
          <iframe
            className="player"
            title={`${musica.titulo} no Spotify`}
            src={`https://open.spotify.com/embed/track/${musica.spotify_id}`}
            width="100%"
            height="80"
            allow="encrypted-media"
            loading="lazy"
          />
        ) : (
          <button className="ouvir" onClick={() => setTocando(true)}>
            ▶ Ouvir
          </button>
        )
      ) : (
        <a className="ouvir" href={musica.link} target="_blank" rel="noreferrer">
          Abrir no Spotify
        </a>
      )}

      <button
        className={favorita ? 'favoritar ativo' : 'favoritar'}
        onClick={() => onFavoritar(musica)}
      >
        {favorita ? '♥ Favorita' : '♡ Favoritar'}
      </button>
    </article>
  )
}

function Recomendacoes({ musicas, idsFavoritas, onFavoritar, carregando, erro, jaBuscou, aviso }) {
  let conteudo
  if (carregando) {
    conteudo = <p className="vazio">Buscando recomendações...</p>
  } else if (erro) {
    conteudo = <p className="vazio">{erro}</p>
  } else if (!jaBuscou) {
    conteudo = <p className="vazio">Digite algo e clique em Buscar.</p>
  } else if (musicas.length === 0) {
    conteudo = (
      <p className="vazio">
        {MODO_DEMO
          ? 'Não encontrei nada parecido na demonstração. Tente o nome de uma banda, palavras como rock, pop, piano, dance, sad, calm, love, ou clique num exemplo.'
          : 'Nenhuma música encontrada. Tente outra busca.'}
      </p>
    )
  } else {
    conteudo = (
      <>
        {aviso && <p className="vazio">{aviso}</p>}
        <div className="grade">
          {musicas.map((m) => (
            <CardMusica
              key={m.id}
              musica={m}
              favorita={idsFavoritas.includes(m.id)}
              onFavoritar={onFavoritar}
            />
          ))}
        </div>
      </>
    )
  }

  return (
    <section id="recomendacoes">
      <h2>Recomendações para você</h2>
      {conteudo}
    </section>
  )
}

function Favoritas({ musicas, onFavoritar }) {
  return (
    <section id="favoritas">
      <h2>Sua playlist ({musicas.length})</h2>

      {musicas.length === 0 ? (
        <p className="vazio">Clique em ♡ nas músicas para montar sua playlist.</p>
      ) : (
        <ul className="playlist">
          {musicas.map((m) => (
            <li key={m.id}>
              <span>{m.capa} {m.titulo} — {m.artista}</span>
              <button onClick={() => onFavoritar(m)}>Remover</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Rodape() {
  return <footer className="rodape">Projeto de recomendação de músicas · feito com React</footer>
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

  // Carrega as consultas de exemplo (vêm do demo.json)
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

  // Os chips de humor filtram o que a API já devolveu
  const musicasFiltradas = resultados.filter(
    (m) => humor === 'Todos' || m.humor === humor
  )

  function alternarFavorita(musica) {
    if (favoritas.some((f) => f.id === musica.id)) {
      setFavoritas(favoritas.filter((f) => f.id !== musica.id))
    } else {
      setFavoritas([...favoritas, musica])
    }
  }

  return (
    <>
      <Cabecalho />
      <main>
        <Busca
          texto={texto}
          setTexto={setTexto}
          aoBuscar={aoBuscar}
          carregando={carregando}
          humor={humor}
          setHumor={setHumor}
          sugestoes={sugestoes}
        />
        <Recomendacoes
          musicas={musicasFiltradas}
          idsFavoritas={favoritas.map((f) => f.id)}
          onFavoritar={alternarFavorita}
          carregando={carregando}
          erro={erro}
          jaBuscou={jaBuscou}
          aviso={aviso}
        />
        <Favoritas musicas={favoritas} onFavoritar={alternarFavorita} />
      </main>
      <Rodape />
    </>
  )
}

export default App