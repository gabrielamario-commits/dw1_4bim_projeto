import { API_URL, buscarDados, escapeHtml, imagemDoAnimal, state } from "./js/shared.js";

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

async function carregarPainel() {
    const erro = document.getElementById("admin-error");
    erro.hidden = true;
    try {
        const dashboard = await buscarDados("admin/dashboard");
        state.animals = dashboard.animais;
        state.categories = dashboard.categorias;
        state.animalsFromDatabase = true;
        document.getElementById("admin-email").textContent = dashboard.admin.email;
        document.getElementById("stat-animais").textContent = dashboard.animais.length;
        document.getElementById("stat-categorias").textContent = dashboard.categorias.length;
        document.getElementById("stat-solicitacoes").textContent = dashboard.solicitacoes.length;

        const lista = document.getElementById("admin-animal-list");
        const amostra = dashboard.animais.slice(0, 6);
        lista.innerHTML = amostra.length
            ? amostra.map((animal) => {
                const imagem = imagemDoAnimal(animal);
                return `
                    <div class="admin-animal-row">
                        ${imagem
                            ? `<img src="${escapeHtml(imagem)}" alt="">`
                            : `<span class="animal-image-placeholder" aria-hidden="true">♡</span>`}
                        <strong>${escapeHtml(animal.nome)}</strong>
                        <span>${escapeHtml(animal.categoria || "Pet")}</span>
                        <span class="availability">Disponível</span>
                    </div>
                `;
            }).join("")
            : `<p class="aviso">Nenhum animal cadastrado.</p>`;
        renderizarSolicitacoes(dashboard.solicitacoes);
        return true;
    } catch (error) {
        console.error("Erro ao carregar painel administrativo:", error);
        if (error.status === 401) {
            state.adminAuthenticated = false;
            document.getElementById("admin-nav-link").hidden = true;
            sessionStorage.setItem("adotapet-login-message", "Sua sessão expirou. Entre novamente para acessar o painel.");
            window.location.hash = "login";
            return false;
        }
        erro.textContent = `${error.message} Verifique a conexão com o banco de dados.`;
        erro.hidden = false;
        return true;
    }
}

export async function initialize() {
    document.getElementById("admin-date").textContent = new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "long"
    }).format(new Date());
    if (!await carregarPainel()) return;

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
            await carregarPainel();
        }
    });

    document.getElementById("admin-logout").addEventListener("click", async () => {
        try {
            const response = await fetch(`${API_URL}/auth/logout`, {
                method: "POST",
                credentials: "include"
            });
            if (!response.ok) throw new Error(`Não foi possível encerrar a sessão (erro ${response.status}).`);
        } catch (error) {
            console.error("Erro ao encerrar a sessão administrativa:", error);
            const mensagem = document.getElementById("admin-error");
            mensagem.textContent = "Não foi possível encerrar a sessão. Verifique se o servidor está ativo e tente novamente.";
            mensagem.hidden = false;
            return;
        }
        state.adminAuthenticated = false;
        document.getElementById("admin-nav-link").hidden = true;
        window.location.hash = "inicio";
    });
}
