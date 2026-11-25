import * as inicio from "../inicio.js";
import * as animais from "../animais.js";
import * as adotar from "../adotar.js";
import * as login from "../login.js";
import * as painel from "../painel.js";
import { buscarDados, state } from "./shared.js";

const pages = {
    inicio: { initialize: inicio.initialize },
    animais: { initialize: animais.initialize },
    adotar: { initialize: adotar.initialize },
    login: { initialize: login.initialize },
    painel: { initialize: painel.initialize }
};

function mostrarMensagemLogin(message) {
    sessionStorage.setItem("adotapet-login-message", message);
    window.location.hash = "login";
}

async function atualizarEndereco() {
    const requestedHash = window.location.hash.slice(1) || "inicio";
    const pageName = requestedHash === "solicitacoes" ? "painel" : requestedHash;
    const page = pages[pageName] ? pageName : "inicio";

    if (page === "painel") {
        try {
            const user = await buscarDados("auth/me");
            state.adminAuthenticated = user.role === "admin";
            if (!state.adminAuthenticated) throw new Error("Acesso restrito à administração.");
            document.getElementById("admin-nav-link").hidden = false;
        } catch (error) {
            console.warn("Acesso administrativo recusado:", error.message);
            state.adminAuthenticated = false;
            document.getElementById("admin-nav-link").hidden = true;
            mostrarMensagemLogin("Entre com a conta de administrador para acessar o painel.");
            return;
        }
    } else if (state.adminAuthenticated) {
        document.getElementById("admin-nav-link").hidden = false;
    }

    document.querySelectorAll(".main-nav [data-view]").forEach((link) => {
        link.classList.toggle("active", link.dataset.view === page);
    });
    document.getElementById("main-nav").classList.remove("open");
    document.getElementById("menu-toggle").setAttribute("aria-expanded", "false");

    const content = document.getElementById("screen-content");
    try {
        const response = await fetch(`${page}.html`);
        if (!response.ok) throw new Error(`Não foi possível carregar a tela ${page} (erro ${response.status}).`);
        content.innerHTML = await response.text();

        let stylesheet = document.getElementById("page-stylesheet");
        if (!stylesheet) {
            stylesheet = document.createElement("link");
            stylesheet.id = "page-stylesheet";
            stylesheet.rel = "stylesheet";
            document.head.append(stylesheet);
        }
        stylesheet.href = `${page}.css`;
    } catch (error) {
        console.error("Erro ao carregar a tela:", error);
        content.innerHTML = `<section class="page-view active"><p class="aviso erro-api">${error.message}</p></section>`;
        return;
    }

    await pages[page].initialize();
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (requestedHash === "solicitacoes") {
        document.getElementById("admin-requests")?.scrollIntoView({ behavior: "smooth" });
    }

    if (page === "login") {
        const message = sessionStorage.getItem("adotapet-login-message");
        if (message) {
            const element = document.getElementById("login-message");
            element.className = "form-message error";
            element.textContent = message;
            sessionStorage.removeItem("adotapet-login-message");
        }
    }
}

document.getElementById("menu-toggle").addEventListener("click", (event) => {
    const menu = document.getElementById("main-nav");
    const isOpen = menu.classList.toggle("open");
    event.currentTarget.setAttribute("aria-expanded", String(isOpen));
});

document.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view-link]");
    if (button) window.location.hash = button.dataset.viewLink;
});

window.addEventListener("hashchange", atualizarEndereco);
atualizarEndereco();
