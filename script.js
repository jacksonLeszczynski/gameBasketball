document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');

    // UI Elements
    const player1ScoreEl = document.getElementById('player1-score');
    const player2ScoreEl = document.getElementById('player2-score');
    const currentPlayerEl = document.getElementById('current-player');
    const currentThrowEl = document.getElementById('current-throw');
    const shotMeterFill = document.getElementById('shot-meter-fill');
    const winnerMessageEl = document.getElementById('winner-message');
    const winnerTextEl = document.getElementById('winner-text');
    const restartButton = document.getElementById('restart-button');

    // Game State
    let gameState = {
        currentPlayer: 1,
        scores: { player1: 0, player2: 0 },
        currentThrow: 1,
        isShooting: false,
        isAnimating: false,
        gameOver: false,
        shotPower: 0,
        shotMeterInterval: null,
        shootingPositions: [150, 250, 350, 450, 550, 650], // Distances from the hoop
        currentPositionIndex: 0,
    };

    // Game Objects
    const hoop = { x: 700, y: 250, width: 80, height: 10, rimHeight: 20 };
    const backboard = { x: hoop.x + hoop.width - 10, y: hoop.y - 100, width: 10, height: 120 };
    let ball = { x: 0, y: 0, radius: 10, vx: 0, vy: 0, gravity: 0.5 };
    const player = { x: 100, y: canvas.height - 60, width: 40, height: 60 };

    function resetBall() {
        gameState.currentPositionIndex = Math.floor(Math.random() * gameState.shootingPositions.length);
        const shootingX = gameState.shootingPositions[gameState.currentPositionIndex];
        ball.x = shootingX;
        ball.y = player.y - ball.radius;
        ball.vx = 0;
        ball.vy = 0;
    }

    // --- Drawing Functions ---
    function drawCourt() {
        ctx.fillStyle = '#6B4F3B'; // Wooden floor color
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    function drawPlayer() {
        ctx.fillStyle = gameState.currentPlayer === 1 ? '#FF0000' : '#0000FF'; // Red for P1, Blue for P2
        ctx.fillRect(player.x, player.y, player.width, player.height);
    }

    function drawHoop() {
        // Backboard
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(backboard.x, backboard.y, backboard.width, backboard.height);
        // Rim
        ctx.strokeStyle = '#FF8C00';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(hoop.x, hoop.y + hoop.height / 2);
        ctx.lineTo(hoop.x + hoop.width, hoop.y + hoop.height / 2);
        ctx.stroke();
    }

    function drawBall() {
        ctx.fillStyle = '#FF8C00';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.closePath();
    }

    // --- Game Logic ---
    function updateUI() {
        player1ScoreEl.textContent = gameState.scores.player1;
        player2ScoreEl.textContent = gameState.scores.player2;
        currentPlayerEl.textContent = `Gracz ${gameState.currentPlayer}`;
        currentThrowEl.textContent = `${gameState.currentThrow}/6`;
    }

    function startShotMeter() {
        if (gameState.isShooting || gameState.isAnimating || gameState.gameOver) return;
        gameState.isShooting = true;
        gameState.shotPower = 0;
        shotMeterFill.style.width = '0px';
        shotMeterFill.style.height = '0px';

        gameState.shotMeterInterval = setInterval(() => {
            if (gameState.shotPower < 100) {
                gameState.shotPower += 2;
                const size = gameState.shotPower;
                shotMeterFill.style.width = `${size}px`;
                shotMeterFill.style.height = `${size}px`;
            }
        }, 10);
    }

    function releaseShot() {
        if (!gameState.isShooting) return;
        clearInterval(gameState.shotMeterInterval);
        gameState.isShooting = false;
        gameState.isAnimating = true;

        // Calculate trajectory based on power and distance
        const accuracy = gameState.shotPower;
        const distance = hoop.x - ball.x;

        // This is a simplified physics calculation
        const perfectShotPower = 95; // Target power for a good shot
        const powerDifference = Math.abs(accuracy - perfectShotPower);

        ball.vx = distance / 45; // Horizontal speed
        ball.vy = -18 + (powerDifference * 0.2); // Initial vertical speed (higher is worse)

        animateShot();
    }

    function animateShot() {
        ball.x += ball.vx;
        ball.y += ball.vy;
        ball.vy += ball.gravity;

        // Collision detection
        const scored = ball.x > hoop.x && ball.x < hoop.x + hoop.width && ball.y > hoop.y && ball.y < hoop.y + 10 && ball.vy > 0;

        if (scored) {
            gameState.scores[`player${gameState.currentPlayer}`] += 2; // Award points
            endTurn();
            return;
        }

        if (ball.y > canvas.height || ball.x > canvas.width) {
            endTurn();
            return;
        }

        requestAnimationFrame(animateShot);
    }

    function endTurn() {
        gameState.isAnimating = false;

        // Check if the game should end (after player 2's last throw)
        if (gameState.currentPlayer === 2 && gameState.currentThrow === 6) {
            endGame();
            return; // Stop further processing
        }

        gameState.currentThrow++;

        if (gameState.currentThrow > 6) {
            // Switch player
            gameState.currentPlayer = gameState.currentPlayer === 1 ? 2 : 1;
            gameState.currentThrow = 1;
        }

        resetBall();
        updateUI();
    }

    function endGame() {
        gameState.gameOver = true;
        let winnerInfo = "";
        if (gameState.scores.player1 > gameState.scores.player2) {
            winnerInfo = "Wygrywa Gracz 1!";
        } else if (gameState.scores.player2 > gameState.scores.player1) {
            winnerInfo = "Wygrywa Gracz 2!";
        } else {
            winnerInfo = "Remis!";
        }
        winnerTextEl.textContent = winnerInfo;
        winnerMessageEl.classList.remove('hidden');
    }

    function restartGame() {
        gameState.currentPlayer = 1;
        gameState.scores = { player1: 0, player2: 0 };
        gameState.currentThrow = 1;
        gameState.isShooting = false;
        gameState.isAnimating = false;
        gameState.gameOver = false;
        winnerMessageEl.classList.add('hidden');
        resetBall();
        updateUI();
        gameLoop();
    }

    // --- Main Game Loop ---
    function gameLoop() {
        if (gameState.gameOver) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawCourt();
        drawPlayer();
        drawHoop();

        // Only draw the ball. Its position is updated either by animation or by resetBall at turn end.
        drawBall();

        requestAnimationFrame(gameLoop);
    }

    // --- Event Listeners ---
    window.addEventListener('keydown', (e) => {
        if (e.code === 'Space') {
            startShotMeter();
        }
    });

    window.addEventListener('keyup', (e) => {
        if (e.code === 'Space') {
            releaseShot();
        }
    });

    restartButton.addEventListener('click', restartGame);

    // --- Initialize Game ---
    restartGame();
});
