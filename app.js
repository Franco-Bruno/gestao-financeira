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

function obterLimitesMesISO(ym) {
  if (!/^\d{4}-\d{2}$/.test(ym)) {
    const hoje = obterDataHojeISO();
    return { min: hoje, max: hoje, padrao: hoje };
  }
  const [anoStr, mesStr] = ym.split("-");
  const ano = Number(anoStr);
  const mes = Number(mesStr);
  const ultimoDia = new Date(ano, mes, 0).getDate();
  const diaPadrao = Math.min(Number(obterDataHojeISO().slice(8, 10)), ultimoDia);

  const min = `${anoStr}-${mesStr}-01`;
  const max = `${anoStr}-${mesStr}-${String(ultimoDia).padStart(2, "0")}`;
  const padrao = `${anoStr}-${mesStr}-${String(diaPadrao).padStart(2, "0")}`;
  return { min, max, padrao };
}

function normalizarSalariosPorMes(fonte) {
  const mapa = {};
  if (fonte && fonte.salariosPorMes && typeof fonte.salariosPorMes === "object") {
    Object.entries(fonte.salariosPorMes).forEach(([ym, val]) => {
      const num = Number(val);
      if (/^\d{4}-\d{2}$/.test(ym) && !isNaN(num) && num >= 0) {
        mapa[ym] = num;
      }
    });
  }
  const mesBase = fonte && /^\d{4}-\d{2}$/.test(fonte.mesReferencia || "")
    ? fonte.mesReferencia
    : obterMesAtualYM();

  const salarioLegado = Number(fonte && fonte.salario);
  if (Object.keys(mapa).length === 0 && !isNaN(salarioLegado) && salarioLegado > 0) {
    mapa[mesBase] = salarioLegado;
  }
  return mapa;
}

const rawEstado = JSON.parse(localStorage.getItem("app_financas_v2")) || {};
const dataPadrao = obterDataHojeISO();
const mesInicial = /^\d{4}-\d{2}$/.test(rawEstado.mesReferencia || "")
  ? rawEstado.mesReferencia
  : obterMesAtualYM();

let estado = {
  mesReferencia: mesInicial,
  salariosPorMes: normalizarSalariosPorMes(rawEstado),
  despesas: Array.isArray(rawEstado.despesas)
    ? rawEstado.despesas
        .filter((item) => item && typeof item.desc === "string" && !isNaN(Number(item.valor)))
        .map((item) => ({
          id: Number(item.id) || Date.now() + Math.random(),
          desc: item.desc.trim(),
          valor: Number(item.valor),
          data: item.data || dataPadrao
        }))
    : [],
  porcentagens: {
    ...REGRA_PADRAO,
    ...(rawEstado.porcentagens && typeof rawEstado.porcentagens === "object" ? rawEstado.porcentagens : {})
  },
  temaEscuro: typeof rawEstado.temaEscuro === "boolean" ? rawEstado.temaEscuro : false
};

function obterMesAtivo() {
  if (!/^\d{4}-\d{2}$/.test(estado.mesReferencia || "")) {
    estado.mesReferencia = obterMesAtualYM();
  }
  return estado.mesReferencia;
}

function obterSalarioDoMes(ym) {
  const val = Number(estado.salariosPorMes[ym]);
  return !isNaN(val) && val >= 0 ? val : 0;
}

function salvarEstado() {
  localStorage.setItem("app_financas_v2", JSON.stringify(estado));
  renderizar();
}

function exportarBackupJSON() {
  const mesAtivo = obterMesAtivo();
  const payload = {
    app: "gestao-financeira-pessoal",
    versao: 2,
    exportadoEm: new Date().toISOString(),
    dados: {
      ...estado,
      salario: obterSalarioDoMes(mesAtivo)
    }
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

      const mesImportado = /^\d{4}-\d{2}$/.test(fonte.mesReferencia || "")
        ? fonte.mesReferencia
        : obterMesAtualYM();

      estado = {
        mesReferencia: mesImportado,
        salariosPorMes: normalizarSalariosPorMes(fonte),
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

function formatarMesAnoBR(ym) {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym || "";
  const [ano, mes] = ym.split("-");
  const meses = [
    "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
    "Jul", "Ago", "Set", "Out", "Nov", "Dez"
  ];
  const idx = Number(mes) - 1;
  return idx >= 0 && idx < 12 ? `${meses[idx]}/${ano}` : ym;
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

function alternarMenuOpcoes(event) {
  event.stopPropagation();
  const dropdown = document.getElementById("dropdown-opcoes");
  const botao = document.getElementById("btn-menu-opcoes");
  if (!dropdown || !botao) return;
  const aberto = dropdown.classList.toggle("aberto");
  botao.setAttribute("aria-expanded", String(aberto));
}

function fecharMenuOpcoes() {
  const dropdown = document.getElementById("dropdown-opcoes");
  const botao = document.getElementById("btn-menu-opcoes");
  if (dropdown) dropdown.classList.remove("aberto");
  if (botao) botao.setAttribute("aria-expanded", "false");
}

function abrirResumoGeral() {
  fecharMenuOpcoes();
  const painel = document.getElementById("painel-resumo-geral");
  if (painel) {
    painel.classList.add("aberto");
    painel.setAttribute("aria-hidden", "false");
  }
  renderizar();
}

function fecharResumoGeral() {
  const painel = document.getElementById("painel-resumo-geral");
  if (painel) {
    painel.classList.remove("aberto");
    painel.setAttribute("aria-hidden", "true");
  }
}

document.addEventListener("click", (event) => {
  const wrap = document.querySelector(".menu-tres-pontos-wrap");
  if (wrap && !wrap.contains(event.target)) {
    fecharMenuOpcoes();
  }
});

function abrirMenu(num) {
  [1, 2, 3].forEach((i) => {
    document.getElementById("menu-" + i).classList.toggle("ativo", i === num);
    document.getElementById("btn-m" + i).classList.toggle("ativo", i === num);
  });
}

function aoAlterarMesFiltro() {
  const filtroMesInput = document.getElementById("filtro-mes-ano");
  const novoMes = filtroMesInput.value || obterMesAtualYM();
  estado.mesReferencia = novoMes;

  const inputSalario = document.getElementById("input-salario");
  const salMes = obterSalarioDoMes(novoMes);
  inputSalario.value = salMes > 0 ? salMes : "";

  const limites = obterLimitesMesISO(novoMes);
  const inputData = document.getElementById("input-data");
  if (inputData) {
    inputData.min = limites.min;
    inputData.max = limites.max;
    inputData.value = limites.padrao;
  }

  salvarEstado();
}

function salvarSalario() {
  const val = parseFloat(document.getElementById("input-salario").value);
  if (isNaN(val) || val < 0) return alert("Digite um valor válido para o salário.");
  const mesAtivo = obterMesAtivo();
  estado.salariosPorMes[mesAtivo] = val;
  salvarEstado();
  mostrarAviso(`Salário de ${formatarMesAnoBR(mesAtivo)} salvo com sucesso!`);
}

function gerarDatasRepeticaoISO(dataInicialISO, mesFinalYM) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataInicialISO)) {
    return [obterDataHojeISO()];
  }

  const mesInicialYM = dataInicialISO.slice(0, 7);
  if (!mesFinalYM || !/^\d{4}-\d{2}$/.test(mesFinalYM) || mesFinalYM <= mesInicialYM) {
    return [dataInicialISO];
  }

  const diaDesejado = Number(dataInicialISO.slice(8, 10));
  const [anoIni, mesIni] = mesInicialYM.split("-").map(Number);
  const [anoFim, mesFim] = mesFinalYM.split("-").map(Number);

  const datas = [];
  let anoAtual = anoIni;
  let mesAtual = mesIni;

  while (anoAtual < anoFim || (anoAtual === anoFim && mesAtual <= mesFim)) {
    const ultimoDiaMes = new Date(anoAtual, mesAtual, 0).getDate();
    const diaAjustado = Math.min(diaDesejado, ultimoDiaMes);
    const anoStr = String(anoAtual);
    const mesStr = String(mesAtual).padStart(2, "0");
    const diaStr = String(diaAjustado).padStart(2, "0");
    datas.push(`${anoStr}-${mesStr}-${diaStr}`);

    mesAtual += 1;
    if (mesAtual > 12) {
      mesAtual = 1;
      anoAtual += 1;
    }
  }

  return datas;
}

function adicionarDespesa() {
  const desc = document.getElementById("input-desc").value.trim();
  const valor = parseFloat(document.getElementById("input-valor").value);
  const mesAtivo = obterMesAtivo();
  const limites = obterLimitesMesISO(mesAtivo);
  const inputData = document.getElementById("input-data");
  const inputRepetirAte = document.getElementById("input-repetir-ate");

  let data = inputData && inputData.value ? inputData.value : limites.padrao;
  const repetirAteYM = inputRepetirAte && inputRepetirAte.value ? inputRepetirAte.value : "";

  if (!desc || isNaN(valor) || valor <= 0) {
    return alert("Preencha descrição e valor maior que zero.");
  }

  if (!data.startsWith(mesAtivo + "-")) {
    data = limites.padrao;
    if (inputData) inputData.value = data;
  }

  const datasGeradas = gerarDatasRepeticaoISO(data, repetirAteYM);
  const baseId = Date.now();

  datasGeradas.forEach((dataItem, indice) => {
    estado.despesas.push({
      id: baseId + indice,
      desc: datasGeradas.length > 1 ? `${desc} (${indice + 1}/${datasGeradas.length})` : desc,
      valor,
      data: dataItem
    });
  });

  document.getElementById("input-desc").value = "";
  document.getElementById("input-valor").value = "";
  if (inputRepetirAte) inputRepetirAte.value = "";

  salvarEstado();

  if (datasGeradas.length > 1) {
    mostrarAviso(`Despesa repetida em ${datasGeradas.length} meses (${formatarMesAnoBR(mesAtivo)} até ${formatarMesAnoBR(datasGeradas[datasGeradas.length - 1].slice(0, 7))}).`);
  } else {
    mostrarAviso(`Despesa adicionada em ${formatarMesAnoBR(mesAtivo)}.`);
  }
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

  const mesSelecionado = obterMesAtivo();
  const anoSelecionado = mesSelecionado.slice(0, 4);

  const filtroMesInput = document.getElementById("filtro-mes-ano");
  if (filtroMesInput.value !== mesSelecionado) {
    filtroMesInput.value = mesSelecionado;
  }

  const salarioMes = obterSalarioDoMes(mesSelecionado);
  const inputSalario = document.getElementById("input-salario");
  if (document.activeElement !== inputSalario) {
    inputSalario.value = salarioMes > 0 ? salarioMes : "";
  }

  const limitesMes = obterLimitesMesISO(mesSelecionado);
  const inputData = document.getElementById("input-data");
  if (inputData) {
    inputData.min = limitesMes.min;
    inputData.max = limitesMes.max;
    if (!inputData.value || !inputData.value.startsWith(mesSelecionado + "-")) {
      inputData.value = limitesMes.padrao;
    }
  }

  const inputRepetirAte = document.getElementById("input-repetir-ate");
  if (inputRepetirAte) {
    inputRepetirAte.min = mesSelecionado;
  }

  preencherInputsPorcentagem();

  document.getElementById("rotulo-mes-topo").textContent = formatarMesAnoBR(mesSelecionado);
  document.getElementById("rotulo-mes-salario").textContent = formatarMesAnoBR(mesSelecionado);
  document.getElementById("ano-referencia").textContent = anoSelecionado;
  document.getElementById("ano-regra-referencia").textContent = anoSelecionado;

  const despesasDoMes = estado.despesas.filter((d) => (d.data || "").startsWith(mesSelecionado + "-"));
  const totalMes = despesasDoMes.reduce((acc, d) => acc + d.valor, 0);
  const saldoMes = salarioMes - totalMes;

  document.getElementById("topo-salario").textContent = formatarMoeda(salarioMes);
  document.getElementById("topo-despesas").textContent = formatarMoeda(totalMes);

  const saldoEl = document.getElementById("topo-saldo");
  saldoEl.textContent = formatarMoeda(saldoMes);
  saldoEl.classList.toggle("saldo-negativo", saldoMes < 0);

  const ul = document.getElementById("lista-despesas");
  ul.innerHTML = despesasDoMes.length
    ? ""
    : `<li>Nenhuma despesa cadastrada em ${formatarMesAnoBR(mesSelecionado)}.</li>`;

  despesasDoMes.forEach((d) => {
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

  const totalAnoDespesas = estado.despesas
    .filter((d) => (d.data || "").startsWith(anoSelecionado + "-"))
    .reduce((acc, d) => acc + d.valor, 0);

  const totalAnoSalarios = Object.entries(estado.salariosPorMes)
    .filter(([ym]) => ym.startsWith(anoSelecionado + "-"))
    .reduce((acc, [, val]) => acc + Number(val || 0), 0);

  document.getElementById("total-mes-selecionado").textContent = formatarMoeda(totalMes);
  document.getElementById("total-acumulado-ano").textContent = formatarMoeda(totalAnoDespesas);

  const ulMes = document.getElementById("lista-despesas-mes");
  if (!despesasDoMes.length) {
    ulMes.innerHTML = `<li>Nenhuma despesa registrada em ${formatarMesAnoBR(mesSelecionado)}.</li>`;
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

  const salarioTotalGeral = Object.values(estado.salariosPorMes)
    .reduce((acc, val) => acc + Number(val || 0), 0);
  const despesasTotalGeral = estado.despesas
    .reduce((acc, d) => acc + Number(d.valor || 0), 0);
  const saldoTotalGeral = salarioTotalGeral - despesasTotalGeral;

  const elGeralSal = document.getElementById("geral-salario-total");
  const elGeralDesp = document.getElementById("geral-despesas-total");
  const elGeralSaldo = document.getElementById("geral-saldo-total");

  if (elGeralSal) elGeralSal.textContent = formatarMoeda(salarioTotalGeral);
  if (elGeralDesp) elGeralDesp.textContent = formatarMoeda(despesasTotalGeral);
  if (elGeralSaldo) {
    elGeralSaldo.textContent = formatarMoeda(saldoTotalGeral);
    elGeralSaldo.classList.toggle("saldo-negativo", saldoTotalGeral < 0);
  }

  const somaPct = CAMPOS_REGRA.reduce((acc, c) => acc + Number(estado.porcentagens[c.chave] || 0), 0);
  const somaArredondada = Math.round(somaPct * 100) / 100;
  const avisoEl = document.getElementById("aviso-soma");

  if (somaArredondada === 100) {
    avisoEl.className = "aviso-soma aviso-ok";
    avisoEl.textContent = "Soma das porcentagens: 100% (distribuição completa do salário anual).";
  } else {
    avisoEl.className = "aviso-soma aviso-alerta";
    avisoEl.textContent = `Atenção: a soma atual é ${formatarPct(somaArredondada)} (o ideal para cobrir 100% do salário anual é somar 100%).`;
  }

  document.getElementById("detalhes-regra").innerHTML = CAMPOS_REGRA
    .map((campo) => {
      const pct = Number(estado.porcentagens[campo.chave] || 0);
      const valorCalculado = totalAnoSalarios * (pct / 100);
      return `<div class="linha-regra"><span>(${formatarPct(pct)}) ${campo.nome}</span><strong>${formatarMoeda(valorCalculado)}</strong></div>`;
    })
    .join("");
}

renderizar();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}