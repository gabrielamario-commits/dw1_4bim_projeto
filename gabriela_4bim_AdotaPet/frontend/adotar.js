import { API_URL, carregarCatalogo, escapeHtml, state } from "./js/shared.js";

function formatarDataLocal(date) {
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

export async function initialize() {
    await carregarCatalogo();

    const textoPet = document.getElementById("texto-pet-selecionado");
    const mensagem = document.getElementById("confirmacao");
    if (state.selectedAnimal) {
        textoPet.innerHTML = `Pet escolhido: <strong>${escapeHtml(state.selectedAnimal.nome)}</strong> (${escapeHtml(state.selectedAnimal.idade || "idade não informada")})`;
    }
    document.getElementById("data-visita").min = formatarDataLocal(new Date());

    document.getElementById("form-adoção").addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!state.selectedAnimal) {
            mensagem.className = "form-message error";
            mensagem.textContent = "Escolha um animal antes de enviar seu interesse.";
            return;
        }
        if (!state.animalsFromDatabase) {
            mensagem.className = "form-message error";
            mensagem.textContent = "Não foi possível confirmar a conexão com o banco de dados. Tente novamente quando o servidor estiver disponível.";
            return;
        }

        const button = event.currentTarget.querySelector('button[type="submit"]');
        button.disabled = true;
        mensagem.className = "form-message";
        mensagem.textContent = "";

        try {
            const response = await fetch(`${API_URL}/solicitacoes-adocao`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    animal_id: state.selectedAnimal.id,
                    nome: document.getElementById("nome-candidato").value,
                    email: document.getElementById("email-candidato").value,
                    data_visita: document.getElementById("data-visita").value,
                    termo_aceito: document.getElementById("termo-aceito").checked
                })
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.erro || "Não foi possível enviar sua solicitação.");

            mensagem.className = "form-message info";
            mensagem.textContent = `Pedido #${result.solicitacao.id} enviado para ${state.selectedAnimal.nome}. A equipe entrará em contato pelo e-mail informado.`;
            event.currentTarget.reset();
            state.selectedAnimal = null;
            textoPet.textContent = "Selecione outro pet na página de animais.";
        } catch (error) {
            console.error("Erro ao enviar solicitação de adoção:", error);
            mensagem.className = "form-message error";
            mensagem.textContent = error instanceof TypeError
                ? "Não foi possível conectar ao servidor. Seus dados não foram enviados."
                : error.message;
        } finally {
            button.disabled = false;
        }
    });
}
