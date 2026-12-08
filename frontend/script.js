const API_URL = `http://${window.location.hostname || "localhost"}:3001/api`;


let animaisCarregados = [];
let categoriasCarregadas = [];
const avisosApi = new Set();
let categoriaSelecionada = null;
let petSelecionado = null;
let termoBusca = "";
let adminAuthenticated = false;
let animaisVindosDoBanco = false;

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
})[character]);

async function buscarDados(endpoint) {
    const response = await fetch(`${API_URL}/${endpoint}`, {
        credentials: "include"
    });

    if (!response.ok) {
        const error = new Error(`Erro ${response.status} ao carregar os dados.`);
        error.status = response.status;
        throw error;
    }

    return response.json();
}

function mostrarErro(elementId, message) {
    const element = document.getElementById(elementId);
    if (!element) return;
    element.innerHTML = `<p class="aviso erro-api">${escapeHtml(message)}</p>`;
}

function atualizarAvisoApi(mensagem) {
    avisosApi.add(mensagem);
    const aviso = document.getElementById("api-status");
    aviso.textContent = `Não foi possível carregar os dados do banco. Nenhum animal de demonstração será exibido. ${[...avisosApi].join(" ")}`;
    aviso.hidden = false;
}

function alternarPagina(pageName) {
    const page = document.querySelector(`[data-page="${pageName}"]`)
        ? pageName
        : "inicio";

    document.querySelectorAll(".page-view").forEach((section) => {
        section.classList.toggle("active", section.dataset.page === page);
    });

    document.querySelectorAll(".main-nav [data-view]").forEach((link) => {
        link.classList.toggle("active", link.dataset.view === page);
    });

    document.getElementById("main-nav").classList.remove("open");
    document.getElementById("menu-toggle").setAttribute("aria-expanded", "false");
    window.scrollTo({ top: 0, behavior: "smooth" });
}

async function carregarPainelAdmin() {
    const erro = document.getElementById("admin-error");
    erro.hidden = true;

    try {
        const dashboard = await buscarDados("admin/dashboard");
        animaisCarregados = dashboard.animais;
        categoriasCarregadas = dashboard.categorias;
        document.getElementById("admin-email").textContent = dashboard.admin.email;
        document.getElementById("stat-animais").textContent = animaisCarregados.length;
        document.getElementById("stat-categorias").textContent = categoriasCarregadas.length;
        document.getElementById("stat-solicitacoes").textContent = dashboard.solicitacoes.length;

        renderizarAnimaisAdmin();
        renderizarCategoriasAdmin();
        renderizarSolicitacoes(dashboard.solicitacoes);
        return true;
    } catch (error) {
        console.error("Erro ao carregar painel administrativo:", error);
        if (error.status === 401) {
            adminAuthenticated = false;
            document.getElementById("admin-nav-link").hidden = true;
            document.getElementById("login-message").className = "form-message error";
            document.getElementById("login-message").textContent = "Sua sessão expirou. Entre novamente para acessar o painel.";
            window.location.hash = "login";
            return false;
        }
        erro.textContent = `${error.message} Verifique a conexão com o banco de dados.`;
        erro.hidden = false;
        return true;
    }
}

function renderizarAnimaisAdmin() {
    const lista = document.getElementById("admin-animal-list");
    lista.innerHTML = animaisCarregados.length
        ? animaisCarregados.map((animal) => `
            <div class="admin-animal-row">
                <img src="${escapeHtml(imagemDoAnimal(animal))}" alt="">
                <strong>${escapeHtml(animal.nome)}</strong>
                <span>${escapeHtml(animal.categoria || "Pet")}</span>
                <button class="admin-animal-delete" type="button" data-animal-delete="${escapeHtml(animal.id)}" aria-label="Excluir ${escapeHtml(animal.nome)}">Excluir</button>
            </div>
        `).join("")
        : `<p class="aviso">Nenhum animal cadastrado.</p>`;
}

function renderizarCategoriasAdmin() {
    const select = document.getElementById("admin-animal-categoria");
    select.innerHTML = `<option value="">Selecione uma categoria</option>${categoriasCarregadas.map((categoria) => `
        <option value="${escapeHtml(categoria.id)}">${escapeHtml(categoria.nome)}</option>
    `).join("")}`;
}

function renderizarSolicitacoes(solicitacoes) {
    const container = document.getElementById("admin-request-list");
    if (!solicitacoes.length) {
        container.innerHTML = `<tr><td colspan="6">Ainda não há solicitações de adoção.</td></tr>`;
        return;
    }

    const statusOptions = [
        ["pendente", "Pendente"],
        ["aprovada", "Aprovada"],
        ["recusada", "Recusada"]
    ];

    container.innerHTML = solicitacoes.map((solicitacao) => {
        const dataVisita = new Date(`${solicitacao.data_visita}T00:00:00`).toLocaleDateString("pt-BR");
        const dataSolicitacao = new Date(solicitacao.criado_em).toLocaleString("pt-BR");
        return `
            <tr>
                <td>${escapeHtml(solicitacao.nome_candidato)}</td>
                <td><a href="mailto:${escapeHtml(solicitacao.email_candidato)}">${escapeHtml(solicitacao.email_candidato)}</a></td>
                <td>${escapeHtml(solicitacao.animal)}</td>
                <td>${escapeHtml(dataVisita)}</td>
                <td>${escapeHtml(dataSolicitacao)}</td>
                <td>
                    <select class="request-status" data-request-status="${escapeHtml(solicitacao.id)}" aria-label="Status da solicitação de ${escapeHtml(solicitacao.nome_candidato)}">
                        ${statusOptions.map(([value, label]) => `
                            <option value="${value}"${solicitacao.status === value ? " selected" : ""}>${label}</option>
                        `).join("")}
                    </select>
                </td>
            </tr>
        `;
    }).join("");
}

async function atualizarEndereco() {
    const hashPage = window.location.hash.slice(1) || "inicio";
    const requestedPage = hashPage === "solicitacoes" ? "painel" : hashPage;

    if (requestedPage === "painel") {
        try {
            const user = await buscarDados("auth/me");
            adminAuthenticated = user.role === "admin";
            if (!adminAuthenticated) throw new Error("Acesso restrito à administração.");

            document.getElementById("admin-nav-link").hidden = false;
            if (!await carregarPainelAdmin()) return;
        } catch (error) {
            console.warn("Acesso administrativo recusado:", error.message);
            adminAuthenticated = false;
            document.getElementById("admin-nav-link").hidden = true;
            alternarPagina("login");
            document.getElementById("login-message").className = "form-message error";
            document.getElementById("login-message").textContent = "Entre com a conta de administrador para acessar o painel.";
            if (window.location.hash !== "#login") window.location.hash = "login";
            return;
        }
    } else if (adminAuthenticated) {
        document.getElementById("admin-nav-link").hidden = false;
    }

    alternarPagina(requestedPage);
    if (hashPage === "solicitacoes" && requestedPage === "painel") {
        document.getElementById("admin-requests").scrollIntoView({ behavior: "smooth" });
    }
}

function imagemDoAnimal(animal) {
    const imagem = String(animal.imagem_url || "").trim().replace(/^\/+/, "");
    return imagem ? encodeURI(imagem) : "imagens/pompom.jpg";
}

function criarCard(animal, compact = false) {
    return `
        <article class="animal-card${compact ? " compact-card" : ""}">
            <img src="${escapeHtml(imagemDoAnimal(animal))}" alt="${escapeHtml(animal.nome)}" loading="lazy">
            <div class="animal-card-body">
                <div class="animal-card-heading"><h3>${escapeHtml(animal.nome)}</h3><span class="availability">Disponível</span></div>
                <p>${escapeHtml(animal.categoria || "Pet")} · ${escapeHtml(animal.idade || "Idade não informada")}</p>
                <button class="button button-green card-select" type="button" data-select-animal="${escapeHtml(animal.id)}">Quero conhecer</button>
            </div>
        </article>
    `;
}

function renderizarAnimais() {
    const vitrine = document.getElementById("vitrine-animais");
    const busca = termoBusca.toLocaleLowerCase("pt-BR");
    const filtrados = animaisCarregados.filter((animal) => {
        const correspondeCategoria = categoriaSelecionada === null
            || Number(animal.categoria_id) === categoriaSelecionada
            || categoriasCarregadas.some((categoria) =>
                Number(categoria.id) === categoriaSelecionada
                && categoria.nome === animal.categoria
            );
        const correspondeBusca = String(animal.nome || "")
            .toLocaleLowerCase("pt-BR")
            .includes(busca);
        return correspondeCategoria && correspondeBusca;
    });

    document.getElementById("resultado-contagem").textContent =
        `${filtrados.length} ${filtrados.length === 1 ? "animal encontrado" : "animais encontrados"}`;

    if (!filtrados.length) {
        vitrine.innerHTML = `<div class="empty-state"><span aria-hidden="true">🐾</span><h2>Nenhum animal encontrado</h2><p>Tente outro nome ou limpe os filtros.</p></div>`;
        return;
    }

    vitrine.innerHTML = filtrados.map((animal) => criarCard(animal)).join("");
}

function renderizarDestaques() {
    const container = document.getElementById("animais-destaque");
    const destaques = animaisCarregados.slice(0, 4);

    if (!destaques.length) {
        container.innerHTML = `<p class="aviso erro-api">Não foi possível carregar os animais em destaque.</p>`;
        return;
    }

    container.innerHTML = destaques.map((animal) => criarCard(animal, true)).join("");
}

function renderizarCategorias() {
    const container = document.getElementById("lista-categorias");
    const todos = `<button class="category-button${categoriaSelecionada === null ? " selected" : ""}" type="button" data-category="">🐾 <span>Todos</span></button>`;
    const categorias = categoriasCarregadas.map((categoria) => `
        <button class="category-button${categoriaSelecionada === Number(categoria.id) ? " selected" : ""}" type="button" data-category="${escapeHtml(categoria.id)}">
            <span class="category-dot" aria-hidden="true">•</span><span>${escapeHtml(categoria.nome)}</span>
        </button>
    `).join("");

    container.innerHTML = todos + categorias;
}

function selecionarPet(id) {
    petSelecionado = animaisCarregados.find((animal) => String(animal.id) === String(id));
    if (!petSelecionado) return;

    document.getElementById("texto-pet-selecionado").innerHTML =
        `Pet escolhido: <strong>${escapeHtml(petSelecionado.nome)}</strong> (${escapeHtml(petSelecionado.idade || "idade não informada")})`;
    document.getElementById("confirmacao").textContent = "";
    window.location.hash = "adotar";
}

async function carregarCategorias() {
    try {
        categoriasCarregadas = await buscarDados("categorias");
        renderizarCategorias();
    } catch (error) {
        console.error("Erro ao carregar categorias:", error);
        categoriasCarregadas = [];
        atualizarAvisoApi("Não foi possível carregar as categorias.");
        renderizarCategorias();
        renderizarAnimais();
    }
}

async function carregarAnimais() {
    try {
        animaisCarregados = await buscarDados("animais");
        animaisVindosDoBanco = true;
        document.body.classList.remove("animals-api-unavailable");
        renderizarAnimais();
        renderizarDestaques();
    } catch (error) {
        console.error("Erro ao carregar animais:", error);
        animaisCarregados = [];
        animaisVindosDoBanco = false;
        document.body.classList.add("animals-api-unavailable");
        atualizarAvisoApi("Não foi possível carregar os animais.");
        renderizarAnimais();
        renderizarDestaques();
    }
}

document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const pageLink = target.closest("[data-view], [data-view-link]");
    if (pageLink) {
        const page = pageLink.dataset.view || pageLink.dataset.viewLink;
        if (page) {
            if (pageLink.tagName === "A") window.location.hash = page;
            else alternarPagina(page);
        }
    }

    const categoryButton = target.closest("[data-category]");
    if (categoryButton) {
        categoriaSelecionada = categoryButton.dataset.category
            ? Number(categoryButton.dataset.category)
            : null;
        renderizarCategorias();
        renderizarAnimais();
    }

    const selectButton = target.closest("[data-select-animal]");
    if (selectButton) selecionarPet(selectButton.dataset.selectAnimal);
});

document.getElementById("admin-request-list").addEventListener("change", async (event) => {
    const select = event.target.closest("[data-request-status]");
    if (!select) return;

    select.disabled = true;
    try {
        const response = await fetch(`${API_URL}/admin/solicitacoes/${encodeURIComponent(select.dataset.requestStatus)}`, {
            method: "PATCH",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: select.value })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.erro || "Não foi possível atualizar o status.");
        document.getElementById("admin-error").hidden = true;
    } catch (error) {
        console.error("Erro ao atualizar status da solicitação:", error);
        const aviso = document.getElementById("admin-error");
        aviso.textContent = error.message;
        aviso.hidden = false;
        await carregarPainelAdmin();
    } finally {
        select.disabled = false;
    }
});

document.getElementById("admin-animal-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const formulario = event.currentTarget;
    const botao = formulario.querySelector('button[type="submit"]');
    const mensagem = document.getElementById("admin-animal-message");
    const imagem = document.getElementById("admin-animal-imagem").files[0];
    botao.disabled = true;
    mensagem.className = "form-message";
    mensagem.textContent = "";

    try {
        if (!imagem) throw new Error("Selecione uma imagem para o animal.");

        const dados = new URLSearchParams({
            nome: document.getElementById("admin-animal-nome").value,
            idade: document.getElementById("admin-animal-idade").value,
            categoria_id: document.getElementById("admin-animal-categoria").value
        });
        const response = await fetch(`${API_URL}/admin/animais?${dados}`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": imagem.type },
            body: imagem
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.erro || "Não foi possível cadastrar o animal.");

        formulario.reset();
        await carregarPainelAdmin();
        await carregarAnimais();
        mensagem.className = "form-message info";
        mensagem.textContent = `${result.animal.nome} foi cadastrado com sucesso.`;
    } catch (error) {
        console.error("Erro ao cadastrar animal:", error);
        mensagem.className = "form-message error";
        mensagem.textContent = error instanceof TypeError
            ? "Não foi possível conectar ao servidor. O animal não foi cadastrado."
            : error.message;
    } finally {
        botao.disabled = false;
    }
});

document.getElementById("admin-animal-list").addEventListener("click", async (event) => {
    if (!(event.target instanceof Element)) return;
    const botao = event.target.closest("[data-animal-delete]");
    if (!botao) return;

    const animal = animaisCarregados.find((item) => String(item.id) === botao.dataset.animalDelete);
    if (!animal || !window.confirm(`Tem certeza que deseja excluir ${animal.nome}?`)) return;

    botao.disabled = true;
    const mensagem = document.getElementById("admin-animal-message");
    mensagem.className = "form-message";
    mensagem.textContent = "";

    try {
        const response = await fetch(`${API_URL}/admin/animais/${encodeURIComponent(botao.dataset.animalDelete)}`, {
            method: "DELETE",
            credentials: "include"
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.erro || "Não foi possível excluir o animal.");

        await carregarPainelAdmin();
        await carregarAnimais();
        mensagem.className = "form-message info";
        mensagem.textContent = `${animal.nome} foi excluído com sucesso.`;
    } catch (error) {
        console.error("Erro ao excluir animal:", error);
        mensagem.className = "form-message error";
        mensagem.textContent = error instanceof TypeError
            ? "Não foi possível conectar ao servidor. O animal não foi excluído."
            : error.message;
        botao.disabled = false;
    }
});

document.getElementById("busca-animal").addEventListener("input", (event) => {
    termoBusca = event.target.value;
    renderizarAnimais();
});

document.getElementById("limpar-busca").addEventListener("click", () => {
    document.getElementById("busca-animal").value = "";
    termoBusca = "";
    renderizarAnimais();
});

document.getElementById("limpar-filtros").addEventListener("click", () => {
    categoriaSelecionada = null;
    document.getElementById("busca-animal").value = "";
    termoBusca = "";
    renderizarCategorias();
    renderizarAnimais();
});

document.getElementById("menu-toggle").addEventListener("click", (event) => {
    const menu = document.getElementById("main-nav");
    const isOpen = menu.classList.toggle("open");
    event.currentTarget.setAttribute("aria-expanded", String(isOpen));
});

document.getElementById("form-adoção").addEventListener("submit", async (event) => {
    event.preventDefault();
    const mensagem = document.getElementById("confirmacao");
    const formulario = event.currentTarget;
    const botao = formulario.querySelector('button[type="submit"]');

    if (!petSelecionado) {
        mensagem.className = "form-message error";
        mensagem.textContent = "Escolha um animal antes de enviar seu interesse.";
        return;
    }

    if (!animaisVindosDoBanco) {
        mensagem.className = "form-message error";
        mensagem.textContent = "O catálogo está em modo de demonstração. As solicitações só podem ser enviadas quando o banco de dados estiver conectado.";
        return;
    }

    botao.disabled = true;
    mensagem.className = "form-message";
    mensagem.textContent = "";

    try {
        const response = await fetch(`${API_URL}/solicitacoes-adocao`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                animal_id: petSelecionado.id,
                nome: document.getElementById("nome-candidato").value,
                email: document.getElementById("email-candidato").value,
                data_visita: document.getElementById("data-visita").value,
                termo_aceito: document.getElementById("termo-aceito").checked
            })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.erro || "Não foi possível enviar sua solicitação.");

        mensagem.className = "form-message info";
        mensagem.textContent = `Pedido #${result.solicitacao.id} enviado para ${petSelecionado.nome}. A equipe entrará em contato pelo e-mail informado.`;
        formulario.reset();
        petSelecionado = null;
        document.getElementById("texto-pet-selecionado").textContent = "Selecione outro pet na página de animais.";
    } catch (error) {
        console.error("Erro ao enviar solicitação de adoção:", error);
        mensagem.className = "form-message error";
        mensagem.textContent = error instanceof TypeError
            ? "Não foi possível conectar ao servidor. Seus dados não foram enviados."
            : error.message;
    } finally {
        botao.disabled = false;
    }
});

document.getElementById("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const mensagem = document.getElementById("login-message");
    const button = event.currentTarget.querySelector('button[type="submit"]');
    button.disabled = true;
    mensagem.className = "form-message";
    mensagem.textContent = "";

    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: document.getElementById("login-email").value,
                password: document.getElementById("login-senha").value
            })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.erro || "Não foi possível entrar.");

        adminAuthenticated = true;
        document.getElementById("admin-nav-link").hidden = false;
        document.getElementById("login-form").reset();
        window.location.hash = "painel";
    } catch (error) {
        console.error("Falha no login administrativo:", error);
        mensagem.className = "form-message error";
        mensagem.textContent = error instanceof TypeError
            ? "Não foi possível conectar ao servidor. Verifique se o backend está ativo."
            : error.message;
    } finally {
        button.disabled = false;
    }
});

document.getElementById("admin-logout").addEventListener("click", async () => {
    try {
        const response = await fetch(`${API_URL}/auth/logout`, {
            method: "POST",
            credentials: "include"
        });
        if (!response.ok) {
            throw new Error(`Não foi possível encerrar a sessão (erro ${response.status}).`);
        }
    } catch (error) {
        console.error("Erro ao encerrar a sessão administrativa:", error);
        const mensagem = document.getElementById("admin-error");
        mensagem.textContent = "Não foi possível encerrar a sessão. Verifique se o servidor está ativo e tente novamente.";
        mensagem.hidden = false;
        return;
    }

    adminAuthenticated = false;
    document.getElementById("admin-nav-link").hidden = true;
    window.location.hash = "inicio";
});

document.getElementById("admin-date").textContent = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long"
}).format(new Date());

const hoje = new Date();
const dataMinima = [
    hoje.getFullYear(),
    String(hoje.getMonth() + 1).padStart(2, "0"),
    String(hoje.getDate()).padStart(2, "0")
].join("-");
document.getElementById("data-visita").min = dataMinima;

window.addEventListener("hashchange", () => {
    atualizarEndereco();
});
atualizarEndereco();
carregarCategorias();
carregarAnimais();
