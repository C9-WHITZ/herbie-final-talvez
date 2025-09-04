const socket = io();

let nomeJogador = "";
let salaAtual = "";
let souHerbie = false;
let possoAcusar = false;

function entrarSala() {
  nomeJogador = document.getElementById("playerName").value.trim();
  const sala = document.getElementById("salaInput").value.trim().toUpperCase();
  const senha = document.getElementById("senhaSala").value.trim();

  if (!nomeJogador || !sala) {
    alert("Preencha o nome e a sala.");
    return;
  }

  socket.emit("entrar-sala", { nomeJogador, sala, senha });
}

socket.on("sala-aceita", (sala) => {
  salaAtual = sala;
  document.getElementById("sala-atual").innerText = `Sala ${sala}`;
  document.getElementById("jogo").classList.remove("hidden");
});

socket.on("sala-recusada", () => {
  alert("Senha incorreta para a sala.");
});

socket.on("atualizar-jogadores", (jogadores) => {
  const div = document.getElementById("jogadores");
  div.innerHTML = "<h3>Jogadores:</h3><ul>" +
    jogadores.map(j => `<li>${j}</li>`).join("") + "</ul>";
});

function startGame() {
  socket.emit("iniciar-jogo", salaAtual);
}

socket.on("nova-pergunta", ({ pergunta, rodada, total, mostrarResposta, respostaCerta }) => {
  log(`📚 Pergunta ${rodada}/${total}: ${pergunta}`);
  if (mostrarResposta) {
    log(`✅ Resposta correta: ${respostaCerta}`);
  }
});

socket.on("resposta-jogador", ({ jogador, resposta }) => {
  log(`💬 ${jogador} respondeu: ${resposta}`);
});

socket.on("voce-e-herbie", () => {
  souHerbie = true;
  log("🤖 Você é Herbie! Lembre-se de mentir sutilmente.");
});

socket.on("permite-acusar", (jogadores) => {
  possoAcusar = true;
  document.getElementById("acusar").classList.remove("hidden");
  const lista = document.getElementById("lista-acusacoes");
  lista.innerHTML = "";
  jogadores.forEach(j => {
    if (j !== nomeJogador) {
      const btn = document.createElement("button");
      btn.innerText = j;
      btn.onclick = () => socket.emit("acusar-herbie", { acusador: nomeJogador, suspeito: j, sala: salaAtual });
      lista.appendChild(btn);
    }
  });
});

socket.on("fim-do-jogo", ({ herbie, acertadores, ranking }) => {
  log(`🏁 O jogo terminou! Herbie era: ${herbie}`);
  if (acertadores.length > 0) {
    log(`🎯 Acertaram: ${acertadores.join(", ")}`);
  } else {
    log(`❌ Ninguém acertou. Herbie venceu!`);
  }

  const tabela = document.getElementById("tabela-final");
  tabela.classList.remove("hidden");
  tabela.innerHTML = "<h3>Ranking:</h3><ul>" +
    ranking.map(p => `<li>${p.nome}: ${p.acertos} acertos</li>`).join("") + "</ul>";
});

function log(msg) {
  const div = document.getElementById("chat-log");
  div.innerHTML += `<p>${msg}</p>`;
  div.scrollTop = div.scrollHeight;
}
