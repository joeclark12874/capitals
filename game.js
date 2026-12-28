// ---------- Settings you can change ----------

// The names in the two-player game.
const PLAYERS = ["Joe", "Jamie"];

// No capital starts with E, F, G or X, so these words avoid those letters.
// Only one starts with I, J, Q, U, Y or Z, so use each of those once at most.
// Only two start with N or O, so use each of those twice at most.
const WORDS = [
  "BATMAN", "BANANA", "ISLAND", "ROBOT", "MUSIC", "HOLIDAY",
  "PANDA", "KOALA", "SALAD", "PIANO", "RADIO", "STORM",
  "CLOUD", "WIZARD", "TROPHY", "PUMPKIN", "PARROT", "DOLPHIN",
  "CACTUS", "CARROT", "PILOT", "COMPASS", "SAILOR", "RAINBOW",
  "PYTHON", "MOUNTAIN"
];

// Short names we also accept. The left side must be simplified (see simplify).
const SHORT_NAMES = {
  washington: "Washington, D.C.",
  luxembourg: "Luxembourg City"
};

// ---------- The state of the current game ----------

let word = "";      // the word being played
let position = 0;   // which letter the player is on (0 is the first)
let used = [];      // capitals already used in this word
let told = [];      // positions where the player asked for the answer

let twoPlayers = false;         // true in the two-player game
let scores = [0, 0];            // points, in the same order as PLAYERS
let waitingForWinner = false;   // true while we wait for a tap on a player

// ---------- The parts of the page we need ----------

const wordBox = document.getElementById("word");
const promptText = document.getElementById("prompt");
const form = document.getElementById("answer-form");
const input = document.getElementById("answer");
const message = document.getElementById("message");
const detail = document.getElementById("detail");
const answerList = document.getElementById("answers");
const map = document.getElementById("map");
const tellMeButton = document.getElementById("tell-me");
const newWordButton = document.getElementById("new-word");
const resetButton = document.getElementById("reset-scores");
const checkButton = form.querySelector("button");
const intro = document.getElementById("intro");
const soloButton = document.getElementById("solo");
const twoPlayersButton = document.getElementById("two-players");
const playersBox = document.getElementById("players");
const playerButtons = document.querySelectorAll(".player");

// ---------- Helper functions ----------

// Makes names easy to compare: "Bogotá" becomes "bogota",
// and "Washington, D.C." becomes "washingtondc".
function simplify(text) {
  return text
    .normalize("NFD")            // splits "á" into "a" and an accent
    .toLowerCase()
    .replace(/[^a-z]/g, "");     // removes everything except a to z
}

// Finds the capital the player typed, or undefined if it isn't in the list.
function findCapital(typed) {
  const name = simplify(typed);
  const fullName = SHORT_NAMES[name] || typed;
  return CAPITALS.find(item => simplify(item.capital) === simplify(fullName));
}

// Is there an unused capital that starts with this letter?
function starterIsLeft(letter) {
  return CAPITALS.some(item =>
    !used.includes(item) && simplify(item.capital).startsWith(letter)
  );
}

// Lists every capital that would be right for this letter.
function possibleAnswers(letter) {
  const unused = CAPITALS.filter(item => !used.includes(item));

  if (starterIsLeft(letter)) {
    return unused.filter(item => simplify(item.capital).startsWith(letter));
  }
  return unused.filter(item => simplify(item.capital).includes(letter));
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// Turns 286000000 into "286 million" and 1400000000 into "1.4 billion".
function formatPopulation(number) {
  if (number >= 1000000000) return number / 1000000000 + " billion";
  if (number >= 1000000) return number / 1000000 + " million";
  return number.toLocaleString("en");
}

// Shows a message, with an optional quieter line under it.
function showMessage(text, type, extra = "") {
  message.textContent = text;
  message.className = type;
  detail.textContent = extra;
}

// ---------- Drawing the page ----------

function drawWord() {
  wordBox.innerHTML = "";

  for (let i = 0; i < word.length; i++) {
    const tile = document.createElement("span");
    tile.textContent = word[i];
    tile.className = "letter";
    if (told.includes(i)) tile.classList.add("told");
    else if (i < position) tile.classList.add("done");
    else if (i === position && !waitingForWinner) tile.classList.add("current");
    else if (twoPlayers) tile.classList.add("blurred");
    wordBox.append(tile);
  }

  const finished = position === word.length && !waitingForWinner;
  // At the end, hide the answer box and make New word the main button
  form.hidden = finished;
  tellMeButton.hidden = finished;
  newWordButton.classList.toggle("main-button", finished);
  resetButton.hidden = !(finished && twoPlayers);

  // While we wait for a tap on Joe or Jamie, nothing else can be used
  input.disabled = waitingForWinner;
  checkButton.disabled = waitingForWinner;
  tellMeButton.disabled = waitingForWinner;
  newWordButton.disabled = waitingForWinner;

  if (waitingForWinner) {
    promptText.textContent = "Who got it first?";
  } else if (finished && twoPlayers) {
    promptText.textContent = "Finished! " + describeScore();
  } else if (finished) {
    promptText.textContent = "Finished! You got " +
      (word.length - told.length) + " of " + word.length + " by yourself.";
  } else if (starterIsLeft(word[position].toLowerCase())) {
    promptText.textContent = "Type a capital that starts with " + word[position];
  } else {
    promptText.textContent = "No capitals left that start with " + word[position] +
      ", so type one that contains it";
  }
}

// Shows a capital's country and population under the answer box.
function showCapital(start, item, type) {
  showMessage(
    start + item.capital + " is the capital of " + item.country,
    type,
    "Country population: about " + formatPopulation(item.population) + " people"
  );
}

function drawScores() {
  playerButtons.forEach((button, i) => {
    button.innerHTML = "";
    addText(button, "name", PLAYERS[i]);
    addText(button, "score", scores[i]);
    button.disabled = !waitingForWinner;
  });
}

function describeScore() {
  const [first, second] = scores;
  if (first === second) return "It's a draw at " + first + " each.";
  if (first > second) return PLAYERS[0] + " leads " + first + " to " + second + ".";
  return PLAYERS[1] + " leads " + second + " to " + first + ".";
}

function addPin(item, wasTold) {
  const pin = document.createElement("span");
  pin.className = wasTold ? "pin told" : "pin";
  pin.style.left = item.mapX + "%";
  pin.style.top = item.mapY + "%";
  pin.title = item.capital;   // shows the name when the mouse is over the pin
  map.append(pin);
}

// Adds a piece of text with a class name, so style.css can style it.
function addText(parent, className, text) {
  const span = document.createElement("span");
  span.className = className;
  span.textContent = text;
  parent.append(span);
}

function addToList(item, wasTold) {
  const line = document.createElement("li");
  addText(line, "capital", item.capital);
  addText(line, "country", item.country);
  addText(line, "population", formatPopulation(item.population) + " people");
  if (wasTold) line.className = "told";
  answerList.append(line);
}

// ---------- Playing the game ----------

function startGame() {
  // Pick a random word, but not the one we just played
  const choices = WORDS.filter(item => item !== word);
  word = pickRandom(choices);
  position = 0;
  used = [];
  told = [];
  waitingForWinner = false;

  answerList.innerHTML = "";
  map.querySelectorAll(".pin").forEach(pin => pin.remove());
  input.value = "";
  showMessage("", "");
  drawWord();
  drawScores();
  input.focus();
}

// Fills in the current letter and moves on to the next one.
// wasTold is true if the player asked for the answer.
function useCapital(item, wasTold) {
  if (wasTold) told.push(position);
  used.push(item);
  position++;
  waitingForWinner = twoPlayers && !wasTold;   // nobody scores if we told them

  addToList(item, wasTold);
  addPin(item, wasTold);

  input.value = "";
  nextLetter();
}

function nextLetter() {
  drawWord();
  drawScores();

  if (waitingForWinner) return;

  if (position === word.length) {
    newWordButton.focus();   // so pressing Enter starts the next word
  } else {
    input.focus();
  }
}

// Gives a point to the player who was tapped (0 is the first player).
function givePoint(player) {
  scores[player]++;
  waitingForWinner = false;
  nextLetter();
}

function resetScores() {
  scores = [0, 0];
  startGame();
}

// Switches between the solo and two-player games, with a new word.
function setMode(isTwoPlayers) {
  twoPlayers = isTwoPlayers;
  playersBox.hidden = !twoPlayers;
  soloButton.classList.toggle("chosen", !twoPlayers);
  twoPlayersButton.classList.toggle("chosen", twoPlayers);
  soloButton.setAttribute("aria-pressed", !twoPlayers);
  twoPlayersButton.setAttribute("aria-pressed", twoPlayers);
  intro.textContent = twoPlayers
    ? "Call out a capital. First to get it scores a point."
    : "Name a capital city for each letter, without repeats.";
  startGame();
}

function tellAnswer() {
  const letter = word[position].toLowerCase();
  const answer = pickRandom(possibleAnswers(letter));

  showCapital("One answer: ", answer, "bad");
  useCapital(answer, true);
}

function checkAnswer(event) {
  event.preventDefault();   // stops the form from reloading the page

  if (input.value.trim() === "") return;

  const letter = word[position].toLowerCase();
  const found = findCapital(input.value);

  if (!found) {
    showMessage("That isn't in this game's list. Check the spelling or try another.", "bad");
    return;
  }

  if (used.includes(found)) {
    showMessage("You've already used " + found.capital + ".", "bad");
    return;
  }

  if (!possibleAnswers(letter).includes(found)) {
    const rule = starterIsLeft(letter) ? "start with " : "contain ";
    showMessage(found.capital + " doesn't " + rule + word[position] + ".", "bad");
    return;
  }

  showCapital("Correct! ", found, "good");
  useCapital(found, false);
}

form.addEventListener("submit", checkAnswer);
tellMeButton.addEventListener("click", tellAnswer);
newWordButton.addEventListener("click", startGame);
resetButton.addEventListener("click", resetScores);
playerButtons.forEach((button, i) => {
  button.addEventListener("click", () => givePoint(i));
});

// Tapping the mode you're already in does nothing
soloButton.addEventListener("click", () => { if (twoPlayers) setMode(false); });
twoPlayersButton.addEventListener("click", () => { if (!twoPlayers) setMode(true); });

setMode(false);   // start with the solo game
