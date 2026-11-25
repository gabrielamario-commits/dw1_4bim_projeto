import { API_URL, state } from "./js/shared.js";

export function initialize() {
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

            state.adminAuthenticated = true;
            document.getElementById("admin-nav-link").hidden = false;
            event.currentTarget.reset();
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
}
