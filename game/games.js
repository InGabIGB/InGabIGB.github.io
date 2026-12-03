const games = [
  {
    id: "freestyle-ski",
    title: "Freestyle Ski",
    description: "Un ride en 3D, des rails, des kickers et des tricks à poser sans finir dans la poudreuse.",
    tag: "3D · FREESTYLE",
    path: "./ski/",
    accentColor: "#a9eff0",
    status: "Disponible"
  },
  {
    id: "night-drive",
    title: "Night Drive",
    description: "Un nouveau jeu est en préparation. Repasse bientôt pour voir ce qui arrive.",
    tag: "ARCADE",
    path: "",
    accentColor: "#d3f27a",
    status: "Bientôt"
  },
  {
    id: "orbit-run",
    title: "Orbit Run",
    description: "Un nouveau jeu est en préparation. Repasse bientôt pour voir ce qui arrive.",
    tag: "SCORE ATTACK",
    path: "",
    accentColor: "#c5a5ff",
    status: "Bientôt"
  }
];

const grid = document.querySelector("#game-grid");

function createGameCard(game, index) {
  const isAvailable = game.status === "Disponible" && game.path;
  const card = document.createElement(isAvailable ? "a" : "article");
  card.className = `game-card${index === 0 ? " featured" : ""}`;
  card.style.setProperty("--accent", game.accentColor);
  card.setAttribute("aria-labelledby", `game-title-${game.id}`);

  if (isAvailable) {
    card.href = game.path;
  }

  const top = document.createElement("div");
  top.className = "card-topline";
  const tag = document.createElement("span");
  tag.className = "card-tag";
  tag.textContent = game.tag;
  const status = document.createElement("span");
  status.className = "card-status";
  status.textContent = game.status;
  top.append(tag, status);

  if (!isAvailable) {
    const icon = document.createElement("span");
    icon.className = "coming-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "↗";
    card.append(top, icon);
  } else {
    card.append(top);
  }

  const title = document.createElement("h3");
  title.id = `game-title-${game.id}`;
  title.textContent = game.title;
  const description = document.createElement("p");
  description.textContent = game.description;
  card.append(title, description);

  if (isAvailable) {
    const action = document.createElement("span");
    action.className = "card-action";
    action.append("Lancer le jeu ");
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    action.append(arrow);
    card.append(action);
  }

  return card;
}

grid.replaceChildren(...games.map(createGameCard));
