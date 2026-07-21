"use strict";

const yearElement = document.querySelector("#current-year");
const canvas = document.querySelector("#game-board");
const statusElement = document.querySelector("#game-status");
const scoreElement = document.querySelector("#score");
const highScoreElement = document.querySelector("#high-score");
const livesElement = document.querySelector("#lives");
const startButton = document.querySelector("#start-game");
const pauseButton = document.querySelector("#pause-game");
const restartButton = document.querySelector("#restart-game");
const showEmailButton = document.querySelector("#show-email");
const emailReveal = document.querySelector("#email-reveal");

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

if (showEmailButton && emailReveal) {
  showEmailButton.addEventListener("click", () => {
    emailReveal.hidden = false;
    showEmailButton.hidden = true;
    showEmailButton.setAttribute("aria-expanded", "true");
  });
}

if (canvas) {
  const context = canvas.getContext("2d");
  const columns = 20;
  const rows = 14;
  const cellWidth = canvas.width / columns;
  const cellHeight = canvas.height / rows;
  const tickDelay = 160;
  const fruits = ["🍎", "🍇", "🍋", "🥑", "🍉", "🍊", "🍌"];
  const enemyEmoji = "🐸";
  const explosionEmoji = "💥";
  const directions = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };
  const keyDirections = {
    ArrowUp: "up",
    w: "up",
    W: "up",
    ArrowDown: "down",
    s: "down",
    S: "down",
    ArrowLeft: "left",
    a: "left",
    A: "left",
    ArrowRight: "right",
    d: "right",
    D: "right"
  };
  const state = {
    snake: [],
    direction: directions.right,
    nextDirection: directions.right,
    food: null,
    foodFruit: fruits[0],
    enemy: null,
    explosion: null,
    score: 0,
    lives: 3,
    highScore: readHighScore(),
    running: false,
    paused: false,
    timer: null,
    enemyRespawnTimer: null,
    tickCount: 0,
    fruitIndex: 0,
    collisionCooldown: 0
  };

  function readHighScore() {
    try {
      return Number(window.localStorage.getItem("jsunny217-high-score")) || 0;
    } catch (error) {
      return 0;
    }
  }

  function saveHighScore() {
    try {
      window.localStorage.setItem("jsunny217-high-score", String(state.highScore));
    } catch (error) {
      // Storage is optional for local file and private browsing support.
    }
  }

  function sameCell(first, second) {
    return first && second && first.x === second.x && first.y === second.y;
  }

  function isOpposite(first, second) {
    return first.x === -second.x && first.y === -second.y;
  }

  function randomEmptyCell() {
    const occupied = state.snake.concat(state.food || [], state.enemy || []);
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const candidate = {
        x: Math.floor(Math.random() * columns),
        y: Math.floor(Math.random() * rows)
      };
      if (!occupied.some((cell) => sameCell(cell, candidate))) {
        return candidate;
      }
    }
    return { x: 1, y: 1 };
  }

  function resetSnake() {
    const startX = Math.floor(columns / 2);
    const startY = Math.floor(rows / 2);
    state.snake = [
      { x: startX, y: startY },
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY }
    ];
    state.direction = directions.right;
    state.nextDirection = directions.right;
    state.collisionCooldown = 3;
  }

  function resetState() {
    clearEnemyRespawn();
    resetSnake();
    state.food = null;
    state.foodFruit = fruits[0];
    state.enemy = null;
    state.explosion = null;
    state.score = 0;
    state.lives = 3;
    state.tickCount = 0;
    placeFood();
    spawnEnemy();
    updateHud();
  }

  function placeFood() {
    state.food = randomEmptyCell();
    state.foodFruit = fruits[state.fruitIndex];
    state.fruitIndex = (state.fruitIndex + 1) % fruits.length;
  }

  function spawnEnemy() {
    state.enemy = randomEmptyCell();
    state.explosion = null;
  }

  function clearEnemyRespawn() {
    if (state.enemyRespawnTimer !== null) {
      window.clearTimeout(state.enemyRespawnTimer);
      state.enemyRespawnTimer = null;
    }
  }

  function scheduleEnemyRespawn() {
    clearEnemyRespawn();
    state.enemyRespawnTimer = window.setTimeout(() => {
      state.enemyRespawnTimer = null;
      if (state.running && state.lives > 0) {
        spawnEnemy();
        draw();
      }
    }, 2000);
  }

  function updateHud() {
    if (scoreElement) scoreElement.textContent = String(state.score);
    if (highScoreElement) highScoreElement.textContent = String(state.highScore);
    if (livesElement) livesElement.textContent = String(state.lives);
  }

  function setStatus(message) {
    if (statusElement) statusElement.textContent = message;
  }

  function setDirection(name) {
    const next = directions[name];
    if (!next || isOpposite(next, state.direction) || isOpposite(next, state.nextDirection)) {
      return;
    }
    state.nextDirection = next;
  }

  function handleCollision(enemyHit) {
    if (state.collisionCooldown > 0) return;
    state.lives -= 1;
    state.collisionCooldown = 3;
    if (enemyHit) {
      state.explosion = { ...state.enemy };
      state.enemy = null;
      scheduleEnemyRespawn();
    }
    updateHud();
    if (state.lives <= 0) {
      endGame("게임 오버 - Restart로 다시 시작하세요.");
      return;
    }
    resetSnake();
    setStatus(`충돌했습니다. 남은 생명 ${state.lives}개`);
  }

  function endGame(message) {
    state.running = false;
    state.paused = false;
    if (state.timer !== null) {
      window.clearInterval(state.timer);
      state.timer = null;
    }
    clearEnemyRespawn();
    if (state.score > state.highScore) {
      state.highScore = state.score;
      saveHighScore();
      updateHud();
    }
    if (pauseButton) pauseButton.disabled = true;
    setStatus(message);
    draw();
  }

  function moveEnemy() {
    if (!state.enemy) return;
    const options = Object.values(directions).filter((direction) => {
      const next = { x: state.enemy.x + direction.x, y: state.enemy.y + direction.y };
      return next.x >= 0 && next.x < columns && next.y >= 0 && next.y < rows;
    });
    const direction = options[Math.floor(Math.random() * options.length)];
    state.enemy = { x: state.enemy.x + direction.x, y: state.enemy.y + direction.y };
  }

  function stepGame() {
    if (!state.running || state.paused) return;
    state.direction = state.nextDirection;
    const head = state.snake[0];
    const nextHead = { x: head.x + state.direction.x, y: head.y + state.direction.y };
    const hitWall = nextHead.x < 0 || nextHead.x >= columns || nextHead.y < 0 || nextHead.y >= rows;
    const hitSelf = state.snake.some((segment) => sameCell(segment, nextHead));
    const hitEnemy = sameCell(state.enemy, nextHead);
    if (state.collisionCooldown === 0 && (hitWall || hitSelf || hitEnemy)) {
      handleCollision(hitEnemy);
      draw();
      return;
    }
    state.snake.unshift(nextHead);
    if (sameCell(state.food, nextHead)) {
      state.score += 10;
      state.highScore = Math.max(state.highScore, state.score);
      placeFood();
      updateHud();
    } else {
      state.snake.pop();
    }
    if (state.collisionCooldown > 0) state.collisionCooldown -= 1;
    state.tickCount += 1;
    if (state.tickCount % 2 === 0) moveEnemy();
    if (state.enemy && sameCell(state.enemy, state.snake[0]) && state.collisionCooldown === 0) {
      handleCollision(true);
    }
    draw();
  }

  function startGame() {
    if (state.timer !== null) window.clearInterval(state.timer);
    resetState();
    state.running = true;
    state.paused = false;
    state.timer = window.setInterval(stepGame, tickDelay);
    if (pauseButton) pauseButton.disabled = false;
    setStatus("게임 진행 중");
    draw();
  }

  function togglePause() {
    if (!state.running) return;
    state.paused = !state.paused;
    if (state.paused) {
      setStatus("일시정지됨");
      pauseButton.textContent = "Resume";
    } else {
      setStatus("게임 진행 중");
      pauseButton.textContent = "Pause";
    }
  }

  function restartGame() {
    startGame();
  }

  function drawCell(cell, color, inset = 2) {
    context.fillStyle = color;
    context.fillRect(
      cell.x * cellWidth + inset,
      cell.y * cellHeight + inset,
      cellWidth - inset * 2,
      cellHeight - inset * 2
    );
  }

  function drawFood(cell) {
    context.save();
    context.font = `${Math.floor(cellHeight * 0.82)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(state.foodFruit, cell.x * cellWidth + cellWidth / 2, cell.y * cellHeight + cellHeight / 2 + 1);
    context.restore();
  }

  function drawEnemy(cell) {
    context.save();
    context.font = `${Math.floor(cellHeight * 0.82)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.shadowColor = "#ff5ca8";
    context.shadowBlur = 7;
    context.fillText(enemyEmoji, cell.x * cellWidth + cellWidth / 2, cell.y * cellHeight + cellHeight / 2 + 1);
    context.restore();
  }

  function draw() {
    context.fillStyle = "#0c0c0c";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = "#2b2521";
    context.lineWidth = 1;
    for (let x = 0; x <= columns; x += 1) {
      context.beginPath();
      context.moveTo(x * cellWidth, 0);
      context.lineTo(x * cellWidth, canvas.height);
      context.stroke();
    }
    for (let y = 0; y <= rows; y += 1) {
      context.beginPath();
      context.moveTo(0, y * cellHeight);
      context.lineTo(canvas.width, y * cellHeight);
      context.stroke();
    }
    if (state.food) drawFood(state.food);
    state.snake.forEach((segment, index) => drawCell(segment, index === 0 ? "#f5f1eb" : "#79d5c8", 2));
    if (state.snake[0]) {
      const head = state.snake[0];
      context.fillStyle = "#101010";
      context.beginPath();
      context.arc(
        head.x * cellWidth + cellWidth - 6,
        head.y * cellHeight + 6,
        2.5,
        0,
        Math.PI * 2
      );
      context.fill();
    }
    if (state.enemy) drawEnemy(state.enemy);
    if (state.explosion) {
      context.save();
      context.font = `${Math.floor(cellHeight * 0.92)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
      context.shadowColor = "#ff9956";
      context.shadowBlur = 10;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(
        explosionEmoji,
        state.explosion.x * cellWidth + cellWidth / 2,
        state.explosion.y * cellHeight + cellHeight / 2 + 1
      );
      context.restore();
    }
  }

  document.addEventListener("keydown", (event) => {
    if (keyDirections[event.key]) {
      event.preventDefault();
      setDirection(keyDirections[event.key]);
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (!state.running) startGame();
      else togglePause();
    }
  });

  document.querySelectorAll("[data-direction]").forEach((button) => {
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      setDirection(button.dataset.direction);
    });
  });

  if (startButton) startButton.addEventListener("click", startGame);
  if (pauseButton) pauseButton.addEventListener("click", togglePause);
  if (restartButton) restartButton.addEventListener("click", restartGame);

  resetState();
  setStatus("시작 버튼을 눌러 게임을 시작하세요.");
  if (pauseButton) pauseButton.disabled = true;
  draw();
}
