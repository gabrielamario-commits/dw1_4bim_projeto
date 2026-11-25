import { carregarCatalogo, criarCard, state } from "./js/shared.js";

export async function initialize() {
    await carregarCatalogo();
    const container = document.getElementById("animais-destaque");
    const destaques = state.animals.slice(0, 4);
    container.innerHTML = destaques.length
        ? destaques.map((animal) => criarCard(animal, true)).join("")
        : state.animalsFromDatabase
            ? `<p class="aviso">Ainda não há animais cadastrados para adoção.</p>`
            : `<p class="aviso erro-api">Não foi possível carregar os animais. Verifique a conexão com o banco de dados.</p>`;
    container.addEventListener("click", (event) => {
        const button = event.target.closest("[data-select-animal]");
        if (button) {
            state.selectedAnimal = state.animals.find((animal) => String(animal.id) === button.dataset.selectAnimal) || null;
            if (state.selectedAnimal) window.location.hash = "adotar";
        }
    });
}
