import { carregarCatalogo, criarCard, escapeHtml, selecionarPet, state } from "./js/shared.js";

let categoriaSelecionada = null;
let termoBusca = "";

function renderizarCategorias() {
    const container = document.getElementById("lista-categorias");
    const todos = `<button class="category-button${categoriaSelecionada === null ? " selected" : ""}" type="button" data-category="">🐾 <span>Todos</span></button>`;
    const categorias = state.categories.map((categoria) => `
        <button class="category-button${categoriaSelecionada === Number(categoria.id) ? " selected" : ""}" type="button" data-category="${escapeHtml(categoria.id)}">
            <span class="category-dot" aria-hidden="true">•</span><span>${escapeHtml(categoria.nome)}</span>
        </button>
    `).join("");
    container.innerHTML = todos + categorias;
}

function renderizarAnimais() {
    const vitrine = document.getElementById("vitrine-animais");
    const busca = termoBusca.toLocaleLowerCase("pt-BR");
    const filtrados = state.animals.filter((animal) => {
        const correspondeCategoria = categoriaSelecionada === null
            || Number(animal.categoria_id) === categoriaSelecionada
            || state.categories.some((categoria) =>
                Number(categoria.id) === categoriaSelecionada
                && categoria.nome === animal.categoria
            );
        return correspondeCategoria && String(animal.nome || "").toLocaleLowerCase("pt-BR").includes(busca);
    });

    document.getElementById("resultado-contagem").textContent =
        `${filtrados.length} ${filtrados.length === 1 ? "animal encontrado" : "animais encontrados"}`;

    vitrine.innerHTML = filtrados.length
        ? filtrados.map((animal) => criarCard(animal)).join("")
        : !state.animalsFromDatabase
            ? `<div class="empty-state"><span aria-hidden="true">🐾</span><h2>Não foi possível carregar os animais</h2><p>Verifique se o servidor está ativo e conectado ao banco de dados.</p></div>`
            : `<div class="empty-state"><span aria-hidden="true">🐾</span><h2>Nenhum animal encontrado</h2><p>Tente outro nome ou limpe os filtros.</p></div>`;
}

export async function initialize() {
    categoriaSelecionada = null;
    termoBusca = "";
    await carregarCatalogo();
    renderizarCategorias();
    renderizarAnimais();

    const search = document.getElementById("busca-animal");
    search.addEventListener("input", () => {
        termoBusca = search.value;
        renderizarAnimais();
    });
    document.getElementById("limpar-busca").addEventListener("click", () => {
        search.value = "";
        termoBusca = "";
        renderizarAnimais();
    });
    document.getElementById("limpar-filtros").addEventListener("click", () => {
        categoriaSelecionada = null;
        search.value = "";
        termoBusca = "";
        renderizarCategorias();
        renderizarAnimais();
    });
    document.getElementById("lista-categorias").addEventListener("click", (event) => {
        const button = event.target.closest("[data-category]");
        if (!button) return;
        categoriaSelecionada = button.dataset.category ? Number(button.dataset.category) : null;
        renderizarCategorias();
        renderizarAnimais();
    });
    document.getElementById("vitrine-animais").addEventListener("click", (event) => {
        const button = event.target.closest("[data-select-animal]");
        if (button) selecionarPet(button.dataset.selectAnimal);
    });
}
