import { useEffect, useState, useRef } from "react";
import {
  ArrowRight,
  Gift,
  Plus,
  Monitor,
  Wifi,
  Users,
  KeyRound,
  ChevronLeft,
} from "lucide-react";
import { send, Rejected } from "./api.js";
import type { View, Command } from "../contracts/game.js";
import { Room } from "./Room.js";
import "./styles.css";
const params = new URLSearchParams(location.search),
  link = params.get("sala") ?? "",
  screen = params.has("pantalla");
export function App() {
  const [code, setCode] = useState(link),
    [v, set] = useState<View>(),
    [mode, change] = useState("join"),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [offline, lost] = useState(false);
  const seq = useRef(0);
  const room = v?.code ?? link;
  useEffect(() => {
    if (!room) return;
    let stopped = false,
      timer: number,
      controller: AbortController;
    async function sync() {
      const id = seq.current;
      controller = new AbortController();
      try {
        const fresh = await send(
          { action: "sync", code: room },
          AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
        );
        if (!stopped && id === seq.current) {
          set(fresh);
          lost(false);
        }
      } catch (e) {
        if (!stopped && id === seq.current) {
          if (e instanceof Rejected) warn(e.message);
          else lost(true);
        }
      }
      if (!stopped) timer = window.setTimeout(() => void sync(), 1200);
    }
    void sync();
    return () => {
      stopped = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [room]);
  async function run(c: Command) {
    wait(true);
    warn("");
    seq.current++;
    try {
      const fresh = await send(c);
      set(fresh);
      lost(false);
      history.replaceState(
        null,
        "",
        "?sala=" + fresh.code + (screen ? "&pantalla" : ""),
      );
    } catch (e) {
      if (e instanceof Rejected) warn(e.message);
      else {
        lost(true);
        warn("No pudimos confirmar la acción. Revisá tu conexión.");
      }
    } finally {
      seq.current++;
      wait(false);
    }
  }
  const host = mode === "host",
    watch = mode === "watch",
    inside = v && (v.me !== -1 || screen);
  return (
    <>
      <header>
        <a href="/">
          <Gift /> Amigo Secreto
        </a>
        {room && (
          <small>
            <Wifi size={16} />
            {offline ? "Reconectando…" : v ? "En línea" : "Conectando…"}
          </small>
        )}
      </header>
      <main className={inside ? "playing" : ""}>
        {!inside && (
          <section className="intro">
            <div className="eyebrow">✦ EDICIÓN NAVIDEÑA ✦</div>
            <h1>
              Amigo <em>Secreto</em>
            </h1>
            <p>Escuchá las pistas, votá y adiviná quién recibe cada regalo.</p>
            <small>
              <Users size={18} /> 5 o 6 jugadores · 1 anfitrión
            </small>
          </section>
        )}
        <section className="card">
          {offline && (
            <p role="alert">
              Sin conexión.{" "}
              {room ? "Intentando reconectar…" : "Volvé a intentarlo."}
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          {inside ? (
            <Room
              key={v.revision}
              v={v}
              disabled={busy || offline}
              act={(action, target) => {
                void run({
                  action,
                  code: v.code,
                  revision: v.revision,
                  ...(target === undefined ? {} : { target }),
                });
              }}
            />
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                if (watch) {
                  location.assign("?sala=" + code + "&pantalla");
                  return;
                }
                void run(
                  host
                    ? {
                        action: "create",
                        password: data.get("password") as string,
                      }
                    : {
                        action: "join",
                        code,
                        name: data.get("name") as string,
                      },
                );
              }}
            >
              <h2>
                {host
                  ? "Creá una partida"
                  : watch
                    ? "Pantalla pública"
                    : "Unite a la partida"}
              </h2>
              {host ? (
                <label>
                  <KeyRound size={17} /> Clave de administración
                  <input
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                  />
                </label>
              ) : (
                <>
                  <label>
                    Código de partida
                    <input
                      className="pin"
                      placeholder="000000"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      required
                      maxLength={6}
                      value={code}
                      onChange={(e) =>
                        setCode(e.target.value.replace(/\D/g, ""))
                      }
                    />
                  </label>
                  {!watch && (
                    <label>
                      Tu nombre
                      <input
                        name="name"
                        required
                        maxLength={24}
                        placeholder="Escribí tu nombre"
                        autoComplete="given-name"
                      />
                    </label>
                  )}
                </>
              )}
              <button disabled={busy}>
                {busy
                  ? "Conectando…"
                  : host
                    ? "Crear partida"
                    : watch
                      ? "Ver partida"
                      : "Entrar a la partida"}{" "}
                <ArrowRight size={20} />
              </button>
              {mode === "join" ? (
                <>
                  <div className="divide">o</div>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      warn("");
                      change("host");
                    }}
                  >
                    <Plus size={20} />
                    Crear partida
                  </button>
                  <button
                    type="button"
                    className="plain"
                    onClick={() => {
                      warn("");
                      change("watch");
                    }}
                  >
                    <Monitor size={17} />
                    Pantalla pública
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="plain"
                  onClick={() => {
                    warn("");
                    change("join");
                  }}
                >
                  <ChevronLeft />
                  Volver
                </button>
              )}
            </form>
          )}
        </section>
      </main>
    </>
  );
}
