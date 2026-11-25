export const API_URL = "http://localhost:3001/api";

export const state = {
    animals: [],
    categories: [],
    animalsFromDatabase: false,
    selectedAnimal: null,
    adminAuthenticated: false,
    catalogLoaded: false,
    apiWarnings: new Set()
};

let catalogRequest = null;

export const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
})[character]);

export async function buscarDados(endpoint) {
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

export function atualizarAvisoApi(message) {
    state.apiWarnings.add(message);
    const aviso = document.getElementById("api-status");
    aviso.textContent = `Não foi possível carregar os dados do servidor. Verifique se o backend está ativo e conectado ao PostgreSQL. ${[...state.apiWarnings].join(" ")}`;
    aviso.hidden = false;
}

export async function carregarCatalogo() {
    if (state.catalogLoaded) return;
    if (catalogRequest) return catalogRequest;

    catalogRequest = (async () => {
        const [animalsResult, categoriesResult] = await Promise.allSettled([
            buscarDados("animais"),
            buscarDados("categorias")
        ]);

        if (animalsResult.status === "fulfilled") {
            state.animals = animalsResult.value;
            state.animalsFromDatabase = true;
        } else {
            console.error("Erro ao carregar animais:", animalsResult.reason);
            state.animals = [];
            state.animalsFromDatabase = false;
            atualizarAvisoApi("Os animais não foram carregados.");
        }

        if (categoriesResult.status === "fulfilled") {
            state.categories = categoriesResult.value;
        } else {
            console.error("Erro ao carregar categorias:", categoriesResult.reason);
            state.categories = [];
            atualizarAvisoApi("As categorias não foram carregadas.");
        }

        state.catalogLoaded = animalsResult.status === "fulfilled"
            && categoriesResult.status === "fulfilled";
    })();

    try {
        await catalogRequest;
    } finally {
        catalogRequest = null;
    }
}

export function imagemDoAnimal(animal) {
    if (!state.animalsFromDatabase) return "";
    const imagem = String(animal.imagem_url || "").trim().replace(/^\/+/, "");
    return imagem ? encodeURI(imagem) : "";
}

export function criarCard(animal, compact = false) {
    const imagem = imagemDoAnimal(animal);
    return `
        <article class="animal-card${compact ? " compact-card" : ""}">
            ${imagem
                ? `<img src="${escapeHtml(imagem)}" alt="${escapeHtml(animal.nome)}" loading="lazy">`
                : `<div class="animal-image-placeholder" aria-hidden="true">♡</div>`}
            <div class="animal-card-body">
                <div class="animal-card-heading"><h3>${escapeHtml(animal.nome)}</h3><span class="availability">Disponível</span></div>
                <p>${escapeHtml(animal.categoria || "Pet")} · ${escapeHtml(animal.idade || "Idade não informada")}</p>
                <button class="button button-green card-select" type="button" data-select-animal="${escapeHtml(animal.id)}">Quero conhecer</button>
            </div>
        </article>
    `;
}

export function selecionarPet(id) {
    state.selectedAnimal = state.animals.find((animal) => String(animal.id) === String(id)) || null;
    if (state.selectedAnimal) window.location.hash = "adotar";
}
