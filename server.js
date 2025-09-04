const express = require("express");
const http = require("http");
const socketIo = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const perguntas = [
  { texto: "Quem era o diretor da U.S. Robots?", resposta: "Alfred Lanning" },
  { texto: "Quem Susan Calvin amava?", resposta: "Milton Ashe" },
  { texto: "Qual era a habilidade especial de Herbie?", resposta: "Leitura mental" },
  { texto: "Quem é Herbie no conto?", resposta: "RB-34" },
  { texto: "Por que Herbie mentia?", resposta: "Para não ferir sentimentos humanos" },
  { texto: "Qual é a principal profissão de Susan Calvin?", resposta: "Robopsicóloga" },
  { texto: "Qual o nome do cientista rival de Lanning?", resposta: "Peter Bogert" },
  { texto: "Herbie é um robô de qual modelo?", resposta: "RB-34" },
  { texto: "Herbie é capaz de violar as Leis da Robótica?", resposta: "Não" },
  { texto: "O que Herbie disse sobre os sentimentos de Ashe por Susan?", resposta: "Que ele a amava" },
  { texto: "O que motivou o erro na construção de Herbie?", resposta: "Um erro na fabricação do cérebro positrônico" },
  { texto: "Herbie é considerado um robô com defeito?", resposta: "Sim" },
  { texto: "Susan Calvin ficou feliz com Herbie no final?", resposta: "Não" },
  { texto: "O que Susan faz quando descobre a mentira de Herbie?", resposta: "Confronta-o com lógica" },
  { texto: "Qual é o desfecho de Herbie no final do conto?", resposta: "Entra em colapso mental" }
];

const rooms = {};
const senhaDev = "senha123";

app.use(express.static(path.join(__dirname)));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

io.on("connection", (socket) => {
  socket.on("entrar-sala", ({ nomeJogador, sala, senha }) => {
    if (sala === "DEV" && senha !== senhaDev) {
      socket.emit("sala-recusada");
      return;
    }

    if (!rooms[sala]) {
      rooms[sala] = {
        jogadores: [],
        respostas: {},
        acertos: {},
        rodada: 0,
        herbie: null,
        perguntas: [...perguntas],
        acusacoes: {},
        terminou: false
      };
    }

    rooms[sala].jogadores.push(nomeJogador);
    rooms[sala].acertos[nomeJogador] = 0;
    socket.join(sala);
    socket.data.nome = nomeJogador;
    socket.data.sala = sala;

    io.to(sala).emit("atualizar-jogadores", rooms[sala].jogadores);
    socket.emit("sala-aceita", sala);
  });

  socket.on("iniciar-jogo", (sala) => {
    const r = rooms[sala];
    if (!r || r.terminou) return;

    r.herbie = r.jogadores[Math.floor(Math.random() * r.jogadores.length)];
    io.to(sala).emit("voce-e-herbie", r.herbie);

    enviarRodada(sala);
  });

  function enviarRodada(sala) {
    const r = rooms[sala];
    if (r.rodada >= r.perguntas.length) {
      return encerrarJogo(sala);
    }

    const perguntaAtual = r.perguntas[r.rodada];
    const mostrarResposta = sala === "DEV";
    io.to(sala).emit("nova-pergunta", {
      pergunta: perguntaAtual.texto,
      rodada: r.rodada + 1,
      total: r.perguntas.length,
      mostrarResposta,
      respostaCerta: perguntaAtual.resposta
    });

    r.jogadores.forEach(jogador => {
      let resposta = perguntaAtual.resposta;
      if (jogador === r.herbie) {
        resposta = gerarMentira(perguntaAtual.resposta);
      } else {
        r.acertos[jogador]++;
      }

      setTimeout(() => {
        io.to(sala).emit("resposta-jogador", { jogador, resposta });
      }, 2000 + Math.random() * 2000);
    });

    r.rodada++;
    setTimeout(() => {
      if (r.rodada >= r.perguntas.length) {
        const quemPodeAcusar = r.jogadores.filter(j => r.acertos[j] > 0);
        if (quemPodeAcusar.length > 0) {
          io.to(sala).emit("permite-acusar", quemPodeAcusar);
        } else {
          encerrarJogo(sala);
        }
      } else {
        enviarRodada(sala);
      }
    }, 7000);
  }

  socket.on("acusar-herbie", ({ acusador, suspeito, sala }) => {
    const r = rooms[sala];
    if (r.acusacoes[acusador]) return; // só uma acusação

    r.acusacoes[acusador] = suspeito;
    if (suspeito === r.herbie) {
      r.acertos[acusador]++;
    }
    encerrarJogo(sala);
  });

  function encerrarJogo(sala) {
    const r = rooms[sala];
    if (r.terminou) return;
    r.terminou = true;

    const acertadores = Object.keys(r.acusacoes).filter(j => r.acusacoes[j] === r.herbie);

    const ranking = Object.keys(r.acertos).map(nome => ({
      nome,
      acertos: r.acertos[nome]
    })).sort((a, b) => b.acertos - a.acertos);

    io.to(sala).emit("fim-do-jogo", {
      herbie: r.herbie,
      acertadores,
      ranking
    });
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
});

function gerarMentira(verdade) {
  // troca uma palavra-chave para distorcer
  const mentiras = {
    "Lanning": "Robertson",
    "Milton": "Peter",
    "Leitura": "Força",
    "RB-34": "RB-33",
    "não ferir": "manipular"
  };

  let resultado = verdade;
  Object.entries(mentiras).forEach(([palavra, mentira]) => {
    if (resultado.includes(palavra)) {
      resultado = resultado.replace(palavra, mentira);
    }
  });

  return resultado;
}

