const $ = id => document.getElementById(id);
const p = carregar();

// ---------- Hatsu livre ----------
// O jogador descreve o CONCEITO e define ao menos uma CONDIÇÃO que limite a habilidade.
// O MESTRE avalia (poder, custo, limitação e viabilidade) e define o custo de ativação,
// a manutenção, as condições de utilização e as limitações.
const TIPOS = ["Reforço","Transformação","Emissão","Materialização","Manipulação","Especialização"];
const SUGESTOES = ["Exige contato físico", "Precisa de preparação", "Alcance limitado",
  "Consome aura continuamente", "Funciona apenas sob determinada circunstância", "Traz risco para o próprio usuário"];
const CRITERIOS = ["Poder: o efeito não é forte demais", "Custo: o gasto de aura é proporcional",
  "Limitação: existe uma desvantagem real", "Viabilidade: o personagem consegue executar com o Nen atual"];
const ROTULOS = { pendente: "Aguardando o mestre", aprovada: "Aprovada", ajustes: "Ajustes pedidos", recusada: "Recusada" };
const CUSTO_NOVA = 5, CUSTO_MELHORA = 3; // PE gastos quando o mestre aprova (nova / aprimoramento)
const TEXTOS = ["nome","tipo","secundarios","descricao","condicoes","ativacao","alcance","duracao"];

// O que, se mudar numa habilidade aprovada, exige uma nova avaliação do mestre
const estrutura = h => JSON.stringify([h.descricao, h.condicoes, h.tipo, h.secundarios, h.ativacao, h.alcance, h.duracao]);
let atual = null; // habilidade aberta no formulário
const modoMestre = () => localStorage.getItem("hunterModoMestre") === "1";

// Habilidades do sistema antigo (com pontos) continuam funcionando: viram "aprovadas"
p.habilidades.forEach(h => {
  if (h.status) return;
  Object.assign(h, { status: "aprovada", criterios: [true, true, true, true], usoCondicoes: "", limitacoes: h.condicoes || "",
    obsMestre: "", melhoria: false, manutencao: h.manutencao || 0, custoAura: h.custoAura || 1, ativaDesde: h.ativaDesde ?? null });
});
salvar(p);

if (p.nen.paAtual === null || p.nen.paAtual > paMax(p)) p.nen.paAtual = paMax(p);
const mostrarPA = () => $("paAtual").textContent = `Aura ${p.nen.paAtual}/${paMax(p)} · PE ${p.pe} · Controle ${p.nen.controle}`;
mostrarPA();

TIPOS.forEach(t => $("tipo").add(new Option(t, t)));
SUGESTOES.forEach(s => {
  const b = botao(s, () => {
    const c = $("condicoes");
    c.value = c.value.trim() ? c.value.trim() + "\n" + s : s;
    c.focus();
  }, "sec");
  b.type = "button"; // não envia o formulário
  $("sugestoes").append(b);
});
CRITERIOS.forEach((texto, i) => {
  const rot = el("label"), caixa = el("input");
  caixa.type = "checkbox"; caixa.id = "crit" + i;
  rot.append(caixa, " " + texto);
  $("criterios").append(rot);
});

// ---------- Uso ----------
function usar(h) {
  if (h.custoAura > p.nen.paAtual) { $("msg").textContent = `PA insuficiente para ${h.nome}.`; return; }
  p.nen.paAtual -= h.custoAura;
  if (h.manutencao > 0) h.ativaDesde = p.rodada; // passa a cobrar manutenção por rodada
  $("msg").textContent = `${h.nome} usada (-${h.custoAura} PA).`;
  salvar(p); mostrarPA(); lista.desenhar();
}
function encerrar(h) {
  h.ativaDesde = null;
  $("msg").textContent = `${h.nome} encerrada.`;
  salvar(p); lista.desenhar();
}

// ---------- Avaliação do mestre ----------
let avaliando = null;
const erroAv = t => { $("avErro").textContent = t; };
function cobraPE(h) { return h.status !== "aprovada" || h.melhoria; }

function abrirAvaliacao(h) {
  avaliando = h;
  $("resumoHabilidade").replaceChildren(el("strong", h.nome), el("p", h.descricao), el("p", "Condição: " + h.condicoes, "suave"));
  CRITERIOS.forEach((_, i) => $("crit" + i).checked = !!(h.criterios && h.criterios[i]));
  $("avCusto").value = h.custoAura || "";
  $("avManut").value = h.manutencao || 0;
  $("avUso").value = h.usoCondicoes || "";
  $("avLimites").value = h.limitacoes || "";
  $("avObs").value = h.obsMestre || "";
  $("avCustoPE").textContent = cobraPE(h)
    ? `Ao aprovar, o jogador gasta ${h.melhoria ? CUSTO_MELHORA : CUSTO_NOVA} PE (${h.melhoria ? "aprimoramento" : "nova habilidade"}). PE disponíveis: ${p.pe}.`
    : "Esta habilidade já foi aprovada: reaprovar não gasta PE.";
  erroAv("");
  $("dlgAvaliacao").showModal();
}

function decidir(status) {
  const h = avaliando;
  const criterios = CRITERIOS.map((_, i) => $("crit" + i).checked);
  const custo = Math.floor(Number($("avCusto").value)) || 0;
  const manutencao = Math.max(0, Math.floor(Number($("avManut").value)) || 0);
  const uso = $("avUso").value.trim(), limites = $("avLimites").value.trim(), obs = $("avObs").value.trim();

  if (status === "aprovada") {
    if (!criterios.every(Boolean)) return erroAv("Para aprovar, os quatro critérios precisam estar marcados. Se algum falhar, peça ajustes.");
    if (custo < 1) return erroAv("Defina o custo de ativação (mínimo 1 PA).");
    if (!limites) return erroAv("Descreva as limitações: toda habilidade precisa de uma desvantagem real.");
    if (cobraPE(h)) {
      const pe = h.melhoria ? CUSTO_MELHORA : CUSTO_NOVA;
      if (pe > p.pe) return erroAv(`PE insuficiente: custa ${pe} e o jogador tem ${p.pe}.`);
      p.pe -= pe;
    }
    h.melhoria = false;
  } else if (!obs) {
    return erroAv("Escreva o motivo em Observações, para o jogador saber o que ajustar.");
  }
  Object.assign(h, { status, criterios, custoAura: custo, manutencao, usoCondicoes: uso, limitacoes: limites, obsMestre: obs });
  if (status !== "aprovada") h.ativaDesde = null;
  salvar(p);
  $("dlgAvaliacao").close();
  mostrarPA();
  lista.desenhar();
}
$("avCancelar").addEventListener("click", () => $("dlgAvaliacao").close());
$("avAprovar").addEventListener("click", () => decidir("aprovada"));
$("avAjustes").addEventListener("click", () => decidir("ajustes"));
$("avRecusar").addEventListener("click", () => decidir("recusada"));

$("modoMestre").checked = modoMestre();
$("modoMestre").addEventListener("change", () => {
  localStorage.setItem("hunterModoMestre", $("modoMestre").checked ? "1" : "0");
  lista.desenhar();
});

// ---------- Lista e formulário ----------
const lista = iniciarLista(p, "habilidades", {
  aviso: t => $("msg").textContent = t,
  aposSalvar: mostrarPA,
  vazio: () => ({ nome: "", tipo: TIPOS[0], secundarios: "", descricao: "", condicoes: "", ativacao: "", alcance: "", duracao: "",
    status: "pendente", custoAura: 0, manutencao: 0, usoCondicoes: "", limitacoes: "", obsMestre: "",
    criterios: [false, false, false, false], melhoria: false, ativaDesde: null }),
  preencher(h) {
    atual = h;
    TEXTOS.forEach(c => $(c).value = h[c] ?? "");
  },
  ler() {
    const h = Object.assign({}, atual); // mantém o que o mestre já definiu
    TEXTOS.forEach(c => h[c] = $(c).value);
    if (atual.status === "aprovada" && estrutura(h) !== estrutura(atual)) {
      Object.assign(h, { status: "pendente", melhoria: true, ativaDesde: null }); // mudou o que importa: o mestre reavalia
    } else if (atual.status === "ajustes" || atual.status === "recusada") {
      h.status = "pendente"; // reenviada ao mestre
    }
    return h;
  },
  validar(h) {
    if (!h.nome.trim()) return "Dê um nome à habilidade.";
    if (h.descricao.trim().length < 15) return "Explique o conceito: o que a habilidade faz, como funciona e para que serve.";
    if (h.condicoes.trim().length < 8) return "Toda habilidade precisa de pelo menos uma condição que limite o seu funcionamento.";
    return "";
  },
  card(h, card, acoes) {
    const titulo = el("p");
    titulo.append(el("strong", h.nome), el("span", ROTULOS[h.status], "selo " + h.status));
    card.append(titulo, el("p", `${h.tipo}${h.secundarios ? " + " + h.secundarios : ""}`, "suave"), el("p", h.descricao),
      el("p", "Condição: " + h.condicoes, "suave"));
    const det = [["Ativação", h.ativacao], ["Alcance", h.alcance], ["Duração", h.duracao]]
      .filter(d => d[1]).map(d => `${d[0]}: ${d[1]}`).join(" · ");
    if (det) card.append(el("p", det, "suave"));

    if (h.status === "aprovada") {
      card.append(el("p", `Ativação ${h.custoAura} PA · manutenção ${h.manutencao} PA por rodada${h.ativaDesde != null ? " · ATIVA" : ""}`, "suave"));
      if (h.usoCondicoes) card.append(el("p", "Condições de utilização: " + h.usoCondicoes, "suave"));
      if (h.limitacoes) card.append(el("p", "Limitações: " + h.limitacoes, "suave"));
      if (h.ativaDesde != null) acoes.append(botao("Encerrar", () => encerrar(h), "sec"));
      else acoes.append(botao(`Usar (-${h.custoAura} PA)`, () => usar(h)));
    } else if (h.obsMestre && h.status !== "pendente") {
      card.append(el("p", "Mestre: " + h.obsMestre, "aviso"));
    }
    if (modoMestre()) acoes.append(botao("Avaliar (mestre)", () => abrirAvaliacao(h), "sec"));
  }
});

iniciarRodadas(p, () => { mostrarPA(); lista.desenhar(); });