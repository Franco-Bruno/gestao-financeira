const REGRA_PADRAO = {
  investimentos: 10,
  reserva: 15,
  lazer: 10,
  desenvolvimento: 15,
  despesas: 50
};

const CAMPOS_REGRA = [
  { chave: "investimentos", nome: "Investimentos", idInput: "pct-investimentos" },
  { chave: "reserva", nome: "Reserva de emergência", idInput: "pct-reserva" },
  { chave: "lazer", nome: "Lazer", idInput: "pct-lazer" },
  { chave: "desenvolvimento", nome: "Desenvolvimento pessoal", idInput: "pct-desenvolvimento" },
  { chave: "despesas", nome: "Despesas", idInput: "pct-despesas" }
];

function obterDataHojeISO() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function obterMesAtualYM() {
  return obterDataHojeISO().slice(0, 7);
}

let estado = JSON.parse(localStorage.getItem("app_financas_v2")) || {
  salario: 0,
  despesas: [],
  porcentagens: { ...REGRA_PADRAO },
  temaEscuro: false
};

if (!estado.porcentagens) {
  estado.porcentagens = { ...REGRA_PADRAO };
}

if (typeof estado.temaEscuro !== "boolean") {
  estado.temaEscuro = false;
}

const dataPadrao = obterDataHojeISO();
estado.despesas = (estado.despesas || []).map((item) => ({
  ...item,
  data: item.data || dataPadrao
}));

function salvarEstado() {
  localStorage.setItem("app_financas_v2", JSON.stringify(estado));
  renderizar();
}

function exportarBackupJSON() {
  const payload = {
    app: "gestao-financeira-pessoal",
    versao: 1,
    exportadoEm: new Date().toISOString(),
    dados: estado
  };

  const jsonTexto = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonTexto], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = `gestao-financeira-backup-${obterDataHojeISO()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  mostrarAviso("Backup (.json) exportado com sucesso!");
}

function abrirSeletorBackup() {
  const inputArquivo = document.getElementById("input-arquivo-backup");
  if (!inputArquivo) return;
  inputArquivo.value = "";
  inputArquivo.click();
}

function importarBackupJSON(event) {
  const arquivo = event.target.files && event.target.files[0];
  if (!arquivo) return;

  const leitor = new FileReader();
  leitor.onload = function () {
    try {
      const parsed = JSON.parse(leitor.result);
      const fonte = parsed && parsed.dados && typeof parsed.dados === "object" ? parsed.dados : parsed;

      if (!fonte || typeof fonte !== "object" || !Array.isArray(fonte.despesas)) {
        return mostrarAviso("Arquivo de backup inválido.");
      }

      const salarioLimpo = Number(fonte.salario);
      estado = {
        salario: !isNaN(salarioLimpo) && salarioLimpo >= 0 ? salarioLimpo : 0,
        despesas: fonte.despesas
          .filter((item) => item && typeof item.desc === "string" && !isNaN(Number(item.valor)))
          .map((item) => ({
            id: Number(item.id) || Date.now() + Math.random(),
            desc: item.desc.trim(),
            valor: Number(item.valor),
            data: item.data || obterDataHojeISO()
          })),
        porcentagens: {
          ...REGRA_PADRAO,
          ...(fonte.porcentagens && typeof fonte.porcentagens === "object" ? fonte.porcentagens : {})
        },
        temaEscuro: Boolean(fonte.temaEscuro)
      };

      salvarEstado();
      mostrarAviso("Backup restaurado com sucesso!");
    } catch (erro) {
      mostrarAviso("Não foi possível ler o arquivo .json selecionado.");
    }
  };

  leitor.readAsText(arquivo);
}

let timerAviso = null;

function mostrarAviso(mensagem) {
  const el = document.getElementById("aviso-toast");
  if (!el) return;
  el.textContent = mensagem;
  el.classList.add("visivel");
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => {
    el.classList.remove("visivel");
  }, 3000);
}

function formatarMoeda(valor) {
  const formatado = Math.abs(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  return valor < 0 ? `- ${formatado}` : formatado;
}

function formatarPct(valor) {
  return Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "%";
}

function formatarDataBR(dataISO) {
  if (!dataISO || !/^\d{4}-\d{2}-\d{2}$/.test(dataISO)) return "";
  const [ano, mes, dia] = dataISO.split("-");
  return `${dia}/${mes}/${ano}`;
}

function aplicarTema() {
  document.body.classList.toggle("tema-escuro", estado.temaEscuro);
  const btnTema = document.getElementById("btn-tema-escuro");
  if (btnTema) {
    btnTema.setAttribute("aria-pressed", String(estado.temaEscuro));
    btnTema.textContent = estado.temaEscuro ? "Tema claro" : "Tema escuro";
  }
}

function alternarTemaEscuro() {
  estado.temaEscuro = !estado.temaEscuro;
  salvarEstado();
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
  mostrarAviso("Salário salvo com sucesso!");
}

function adicionarDespesa() {
  const desc = document.getElementById("input-desc").value.trim();
  const valor = parseFloat(document.getElementById("input-valor").value);
  const data = document.getElementById("input-data").value || obterDataHojeISO();
  if (!desc || isNaN(valor) || valor <= 0) return alert("Preencha descrição e valor maior que zero.");
  estado.despesas.push({ id: Date.now(), desc, valor, data });
  document.getElementById("input-desc").value = "";
  document.getElementById("input-valor").value = "";
  salvarEstado();
}

let idParaExcluir = null;

function removerDespesa(id) {
  const despesa = estado.despesas.find((item) => item.id === id);
  if (!despesa) return;
  idParaExcluir = id;
  document.getElementById("texto-confirmacao").textContent =
    `Deseja realmente excluir a despesa "${despesa.desc}" (${formatarMoeda(despesa.valor)})?`;
  document.getElementById("caixa-confirmacao").classList.add("visivel");
}

function confirmarExclusao() {
  if (idParaExcluir === null) return;
  estado.despesas = estado.despesas.filter((item) => item.id !== idParaExcluir);
  idParaExcluir = null;
  document.getElementById("caixa-confirmacao").classList.remove("visivel");
  salvarEstado();
  mostrarAviso("Despesa excluída com sucesso!");
}

function cancelarExclusao() {
  idParaExcluir = null;
  document.getElementById("caixa-confirmacao").classList.remove("visivel");
}

function lerPorcentagensDoFormulario() {
  const novas = {};
  for (const campo of CAMPOS_REGRA) {
    const raw = document.getElementById(campo.idInput).value;
    const num = parseFloat(raw);
    if (raw === "" || isNaN(num) || num < 0 || num > 100) {
      return { erro: `Informe uma porcentagem válida entre 0 e 100 para "(%) ${campo.nome}".` };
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
  mostrarAviso("Porcentagens atualizadas!");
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
  aplicarTema();

  const inputSalario = document.getElementById("input-salario");
  if (document.activeElement !== inputSalario) {
    inputSalario.value = estado.salario || "";
  }

  const inputData = document.getElementById("input-data");
  if (!inputData.value) {
    inputData.value = obterDataHojeISO();
  }

  const filtroMesInput = document.getElementById("filtro-mes-ano");
  if (!filtroMesInput.value) {
    filtroMesInput.value = obterMesAtualYM();
  }

  preencherInputsPorcentagem();

  const totalDespesas = estado.despesas.reduce((acc, d) => acc + d.valor, 0);
  const saldo = estado.salario - totalDespesas;

  document.getElementById("topo-salario").textContent = formatarMoeda(estado.salario);
  document.getElementById("topo-despesas").textContent = formatarMoeda(totalDespesas);

  const saldoEl = document.getElementById("topo-saldo");
  saldoEl.textContent = formatarMoeda(saldo);
  saldoEl.classList.toggle("saldo-negativo", saldo < 0);

  const ul = document.getElementById("lista-despesas");
  ul.innerHTML = estado.despesas.length
    ? ""
    : "<li>Nenhuma despesa cadastrada ainda.</li>";

  estado.despesas.forEach((d) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <div class="info-despesa">
        <div class="linha-principal-despesa">
          <span>${d.desc}</span>
          <strong>${formatarMoeda(d.valor)}</strong>
        </div>
        <span class="data-despesa">Data: ${formatarDataBR(d.data)}</span>
      </div>
      <button class="btn-del" onclick="removerDespesa(${d.id})">Excluir</button>
    `;
    ul.appendChild(li);
  });

  const mesSelecionado = filtroMesInput.value || obterMesAtualYM();
  const anoSelecionado = mesSelecionado.slice(0, 4);
  document.getElementById("ano-referencia").textContent = anoSelecionado;

  const despesasDoMes = estado.despesas.filter((d) => (d.data || "").startsWith(mesSelecionado));
  const totalMes = despesasDoMes.reduce((acc, d) => acc + d.valor, 0);

  const totalAno = estado.despesas
    .filter((d) => (d.data || "").startsWith(anoSelecionado + "-"))
    .reduce((acc, d) => acc + d.valor, 0);

  document.getElementById("total-mes-selecionado").textContent = formatarMoeda(totalMes);
  document.getElementById("total-acumulado-ano").textContent = formatarMoeda(totalAno);

  const ulMes = document.getElementById("lista-despesas-mes");
  if (!despesasDoMes.length) {
    ulMes.innerHTML = `<li>Nenhuma despesa registrada em ${mesSelecionado}.</li>`;
  } else {
    ulMes.innerHTML = despesasDoMes
      .map(
        (d) => `
          <li>
            <div class="info-despesa">
              <div class="linha-principal-despesa">
                <span>${d.desc}</span>
                <strong>${formatarMoeda(d.valor)}</strong>
              </div>
              <span class="data-despesa">Data: ${formatarDataBR(d.data)}</span>
            </div>
          </li>
        `
      )
      .join("");
  }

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
      return `<div class="linha-regra"><span>(${formatarPct(pct)}) ${campo.nome}</span><strong>${formatarMoeda(valorCalculado)}</strong></div>`;
    })
    .join("");

  const saldoFormatadoHtml = saldo < 0
    ? `<span class="saldo-negativo">${formatarMoeda(saldo)}</span>`
    : formatarMoeda(saldo);

  document.getElementById("calculo-final").innerHTML =
    `Salário (${formatarMoeda(estado.salario)}) − Despesas (${formatarMoeda(totalDespesas)}) = Saldo ${saldoFormatadoHtml}`;
}

renderizar();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}