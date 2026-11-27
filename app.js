const REGRA_PADRAO = {
  investimentos: 30,
  reserva: 20,
  lazer: 10,
  desenvolvimento: 10,
  despesas: 30
};

const CAMPOS_REGRA = [
  { chave: "investimentos", nome: "Investimentos", idInput: "pct-investimentos" },
  { chave: "reserva", nome: "Reserva de emergência", idInput: "pct-reserva" },
  { chave: "lazer", nome: "Lazer", idInput: "pct-lazer" },
  { chave: "desenvolvimento", nome: "Desenvolvimento pessoal", idInput: "pct-desenvolvimento" },
  { chave: "despesas", nome: "Despesas (meta)", idInput: "pct-despesas" }
];

let estado = JSON.parse(localStorage.getItem("app_financas_v2")) || {
  salario: 0,
  despesas: [],
  porcentagens: { ...REGRA_PADRAO }
};

if (!estado.porcentagens) {
  estado.porcentagens = { ...REGRA_PADRAO };
}

function salvarEstado() {
  localStorage.setItem("app_financas_v2", JSON.stringify(estado));
  renderizar();
}

function formatarMoeda(valor) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatarPct(valor) {
  return Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "%";
}

function abrirMenu(num) {
  [1, 2, 3].forEach((i) => {
    document.getElementById("menu-" + i).classList.toggle("ativo", i === num);
    document.getElementById("btn-m" + i).classList.toggle("ativo", i === num);
  });
}

function salvarSalario() {
  const val = parseFloat(document.getElementById("input-salario").value);
  if (isNaN(val) || val < 0) return alert("Digite um valor válido para o salário.");
  estado.salario = val;
  salvarEstado();
  alert("Salário salvo com sucesso!");
}

function adicionarDespesa() {
  const desc = document.getElementById("input-desc").value.trim();
  const valor = parseFloat(document.getElementById("input-valor").value);
  if (!desc || isNaN(valor) || valor <= 0) return alert("Preencha descrição e valor maior que zero.");
  estado.despesas.push({ id: Date.now(), desc, valor });
  document.getElementById("input-desc").value = "";
  document.getElementById("input-valor").value = "";
  salvarEstado();
}

function removerDespesa(id) {
  estado.despesas = estado.despesas.filter((item) => item.id !== id);
  salvarEstado();
}

function lerPorcentagensDoFormulario() {
  const novas = {};
  for (const campo of CAMPOS_REGRA) {
    const raw = document.getElementById(campo.idInput).value;
    const num = parseFloat(raw);
    if (raw === "" || isNaN(num) || num < 0 || num > 100) {
      return { erro: `Informe uma porcentagem válida entre 0 e 100 para "${campo.nome}".` };
    }
    novas[campo.chave] = num;
  }
  return { valores: novas };
}

function salvarPorcentagens() {
  const resultado = lerPorcentagensDoFormulario();
  if (resultado.erro) return alert(resultado.erro);
  estado.porcentagens = resultado.valores;
  salvarEstado();
  alert("Porcentagens atualizadas!");
}

function restaurarPadrao() {
  estado.porcentagens = { ...REGRA_PADRAO };
  salvarEstado();
}

function preencherInputsPorcentagem() {
  CAMPOS_REGRA.forEach((campo) => {
    const input = document.getElementById(campo.idInput);
    if (document.activeElement !== input) {
      input.value = estado.porcentagens[campo.chave];
    }
  });
}

function renderizar() {
  const inputSalario = document.getElementById("input-salario");
  if (document.activeElement !== inputSalario) {
    inputSalario.value = estado.salario || "";
  }

  preencherInputsPorcentagem();

  const totalDespesas = estado.despesas.reduce((acc, d) => acc + d.valor, 0);
  const sobra = estado.salario - totalDespesas;

  document.getElementById("topo-salario").textContent = formatarMoeda(estado.salario);
  document.getElementById("topo-despesas").textContent = formatarMoeda(totalDespesas);
  document.getElementById("topo-saldo").textContent = formatarMoeda(sobra);

  const ul = document.getElementById("lista-despesas");
  ul.innerHTML = estado.despesas.length
    ? ""
    : "<li>Nenhuma despesa cadastrada ainda.</li>";

  estado.despesas.forEach((d) => {
    const li = document.createElement("li");
    li.innerHTML = `<span>${d.desc} — <strong>${formatarMoeda(d.valor)}</strong></span>
                    <button class="btn-del" onclick="removerDespesa(${d.id})">Excluir</button>`;
    ul.appendChild(li);
  });

  const somaPct = CAMPOS_REGRA.reduce((acc, c) => acc + Number(estado.porcentagens[c.chave] || 0), 0);
  const somaArredondada = Math.round(somaPct * 100) / 100;
  const avisoEl = document.getElementById("aviso-soma");

  if (somaArredondada === 100) {
    avisoEl.className = "aviso-soma aviso-ok";
    avisoEl.textContent = "Soma das porcentagens: 100% (distribuição completa do salário).";
  } else {
    avisoEl.className = "aviso-soma aviso-alerta";
    avisoEl.textContent = `Atenção: a soma atual é ${formatarPct(somaArredondada)} (o ideal para cobrir 100% do salário é somar 100%).`;
  }

  document.getElementById("detalhes-regra").innerHTML = CAMPOS_REGRA
    .map((campo) => {
      const pct = Number(estado.porcentagens[campo.chave] || 0);
      const valorCalculado = estado.salario * (pct / 100);
      return `<div class="linha-regra"><span>${campo.nome} (${formatarPct(pct)})</span><strong>${formatarMoeda(valorCalculado)}</strong></div>`;
    })
    .join("");

  document.getElementById("calculo-final").innerHTML =
    `Salário (${formatarMoeda(estado.salario)}) − Total de Despesas (${formatarMoeda(totalDespesas)}) = ${formatarMoeda(sobra)}`;
}

renderizar();