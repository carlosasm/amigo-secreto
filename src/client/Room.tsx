import { useState, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import confetti from "canvas-confetti";
import { Copy, Gift, Trophy } from "lucide-react";
import { position, type View, type Command } from "../contracts/game.js";
type Props = {
  v: View;
  disabled: boolean;
  act: (action: Command["action"], target?: number) => void;
};
function Avatar({ name }: { name: string }) {
  return (
    <b className="avatar">
      {name
        .split(" ")
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase()}
    </b>
  );
}
function Ranking({ players }: { players: View["players"] }) {
  const sorted = [...players].sort((a, b) => b.hits - a.hits);
  return (
    <>
      <h3>Clasificación</h3>
      {sorted.map((p) => {
        const rank = position(players, p.hits);
        return (
          <div key={p.id} className={"row rank place" + rank}>
            <strong>#{rank}</strong>
            {rank <= 3 && <Trophy size={19} />}
            <span>{p.name}</span>
            <b>
              {p.hits}/{p.total} · {Math.round((100 * p.hits) / (p.total || 1))}
              %
            </b>
          </div>
        );
      })}
      <p>Aciertos / votos · Porcentaje de aciertos</p>
    </>
  );
}
export function Room({ v, disabled, act }: Props) {
  const { players, round, phase, me, question } = v,
    n = players.length,
    admin = me === -2,
    giver = players[round]?.name,
    others = players.filter((p) => p.id !== round);
  const [choice, select] = useState(-1),
    [copied, copy] = useState("");
  const url = location.origin + "/?sala=" + v.code;
  const revealing = phase === "REVEAL_RESULT",
    final = phase === "FINAL_RANKING",
    lobby = phase === "LOBBY";
  useEffect(() => {
    if (revealing || final)
      void confetti({
        particleCount: 110,
        spread: 95,
        disableForReducedMotion: true,
        colors: ["#db3342", "#f8ca63", "#24895c"],
      });
  }, [revealing, final]);
  const next = (label: string, blocked = false) =>
    admin && (
      <button disabled={disabled || blocked} onClick={() => act("next")}>
        {label}
      </button>
    );
  const pick = (reveal: boolean) => (
    <>
      <div className="choices">
        {others
          .filter((p) => !reveal || !v.reveals.includes(p.id))
          .map((p) => (
            <button
              className="secondary"
              disabled={disabled}
              aria-pressed={choice === p.id}
              key={p.id}
              onClick={() => select(p.id)}
            >
              <Avatar name={p.name} />
              {p.name}
            </button>
          ))}
      </div>
      <button
        disabled={disabled || choice < 0}
        onClick={() => act(reveal ? "reveal" : "vote", choice)}
      >
        {reveal ? "Revelar entrega" : "Confirmar voto"}
      </button>
    </>
  );
  return (
    <div className="stage">
      <small>
        {admin ? "Administración" : (players[me]?.name ?? "Pantalla pública")} ·
        Sala {v.code}
      </small>
      {lobby ? (
        <>
          <h2>Sala de espera</h2>
          {me < 0 && (
            <>
              <QRCodeSVG value={url} size={138} marginSize={2} />
              <h2 className="code">{v.code}</h2>
              <button
                className="plain"
                onClick={() => {
                  void navigator.clipboard?.writeText(url).then(
                    () => copy("Enlace copiado"),
                    () => copy(url),
                  );
                  if (!navigator.clipboard) copy(url);
                }}
              >
                <Copy size={16} />
                {copied || "Copiar enlace"}
              </button>
            </>
          )}
          <h3>Jugadores ({n}/6)</h3>
          {!n && <p>Compartí el código para que se unan.</p>}
          {players.map((p) => (
            <div className="row" key={p.id}>
              <Avatar name={p.name} />
              <span>{p.name}</span>
              {p.online ? "En línea" : "Sin señal"}
            </div>
          ))}
          {admin ? (
            next("Iniciar partida", n < 5)
          ) : (
            <p>Esperá a que empiece la partida.</p>
          )}
        </>
      ) : final ? (
        <>
          <h2>¡Así quedaron!</h2>
          <div className="podium">
            {[2, 1, 3].map((rank) => {
              const winners = players.filter(
                (p) => position(players, p.hits) === rank,
              );
              return (
                winners.length > 0 && (
                  <div key={rank} className={"place" + rank}>
                    <Trophy />
                    <strong>#{rank}</strong>
                    {winners.map((p) => (
                      <div key={p.id}>{p.name}</div>
                    ))}
                  </div>
                )
              );
            })}
          </div>
          <Ranking players={players} />
        </>
      ) : revealing || phase === "REVEAL_INTRO" ? (
        <>
          <h3>
            Entrega {round + 1} de {n}
          </h3>
          <Gift size={44} />
          <h2>{giver} le regala a…</h2>
          {revealing ? (
            <>
              <h2 className="winner">{players[v.reveals[round]!]!.name}</h2>
              <Ranking players={players} />
              {next(
                round === n - 1
                  ? "Ver clasificación final"
                  : "Siguiente entrega",
              )}
            </>
          ) : admin ? (
            pick(true)
          ) : (
            <p>¡Ya casi lo descubrimos!</p>
          )}
        </>
      ) : (
        <>
          <h3>
            Ronda {round + 1} de {n} · Regala {giver}
          </h3>
          {phase === "ROUND_INTRO" ? (
            <>
              <Gift size={52} />
              <h2>¡Es el turno de {giver}!</h2>
              <p>
                {me === round
                  ? "Respondé en voz alta sin decir el nombre."
                  : "Escuchá las pistas para descubrir quién recibe el regalo."}
              </p>
              {next("Mostrar pregunta")}
            </>
          ) : phase === "ROUND_RESULTS" ? (
            <>
              <h2>¿A quién señalan las pistas?</h2>
              <p>Sospechas acumuladas en las cinco preguntas</p>
              {others.map((p) => (
                <div className="row" key={p.id}>
                  <span>{p.name}</span>
                  <progress value={p.suspicions} max={5 * (n - 1)} />
                  <b>{p.suspicions}</b>
                </div>
              ))}
              {next(
                round === n - 1 ? "Empezar las entregas" : "Siguiente ronda",
              )}
            </>
          ) : (
            <>
              <progress value={question + 1} max="5" />
              <p>Pregunta {question + 1} de 5</p>
              <h2>{v.prompt}</h2>
              {phase === "QUESTION_DISPLAY" ? (
                <>
                  <p>
                    {me === round
                      ? "Respondé en voz alta."
                      : "Escuchá la respuesta de " + giver + "."}
                  </p>
                  {next("Abrir votación")}
                </>
              ) : (
                <>
                  <p>
                    {phase === "VOTING_CLOSED"
                      ? "Votación cerrada"
                      : "Votación abierta"}{" "}
                    · {v.count} de {n - 1} votos
                  </p>
                  {phase === "VOTING_CLOSED" ? (
                    next(
                      question === 4 ? "Ver sospechas" : "Siguiente pregunta",
                    )
                  ) : me === round ? (
                    <p>En esta ronda no votás.</p>
                  ) : me >= 0 ? (
                    v.mine >= 0 ? (
                      <strong>¡Voto confirmado!</strong>
                    ) : (
                      <>
                        <h3>¿Quién recibe el regalo?</h3>
                        {pick(false)}
                      </>
                    )
                  ) : (
                    <p>Esperando los votos…</p>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
