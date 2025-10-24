document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');

    // Asset Management
    const assets = {};
    const assetSources = {
        background: 'assets/background.png',
        player1: 'assets/player1.png',
        player2: 'assets/player2.png',
        ball: 'assets/ball.png',
        hoop: 'assets/hoop.png',
        shoot: 'assets/shoot.wav',
        score: 'assets/score.wav',
        bounce: 'assets/bounce.wav'
    };

    function loadAssets(callback) {
        let loaded = 0;
        const keys = Object.keys(assetSources);
        keys.forEach(key => {
            const source = assetSources[key];
            if (source.endsWith('.png')) {
                const img = new Image();
                assets[key] = img;
                img.onload = () => {
                    loaded++;
                    if (loaded === keys.length) callback();
                };
                img.onerror = () => {
                    console.error(`Error loading image: ${source}`);
                    // Handle error, maybe show a placeholder
                };
                img.src = source;
            } else if (source.endsWith('.wav')) {
                const audio = new Audio();
                assets[key] = audio;
                audio.oncanplaythrough = () => {
                    loaded++;
                    if (loaded === keys.length) callback();
                };
                 audio.onerror = () => {
                    console.error(`Error loading audio: ${source}`);
                    // Handle error
                };
                audio.src = source;
            }
        });
    }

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
    let scale = 1;
    const originalWidth = 800;
    const originalHeight = 600;

    const player = { x: 100, y: originalHeight - 60, width: 40, height: 60 };

    function resizeCanvas() {
        const container = document.getElementById('game-container');
        const newWidth = container.clientWidth > originalWidth ? originalWidth : container.clientWidth;
        scale = newWidth / originalWidth;

        canvas.width = newWidth;
        canvas.height = newWidth * (originalHeight / originalWidth);

        ctx.setTransform(scale, 0, 0, scale, 0, 0); // Apply scaling to all drawing operations
    }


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
        ctx.drawImage(assets.background, 0, 0, canvas.width, canvas.height);
    }

    function drawPlayer() {
        const playerAsset = gameState.currentPlayer === 1 ? assets.player1 : assets.player2;
        ctx.drawImage(playerAsset, player.x, player.y, player.width, player.height);
    }

    function drawHoop() {
        ctx.drawImage(assets.hoop, hoop.x, hoop.y - 100, hoop.width + 10, backboard.height + 20); // Draw a combined hoop/backboard sprite
    }

    function drawBall() {
        ctx.drawImage(assets.ball, ball.x - ball.radius, ball.y - ball.radius, ball.radius * 2, ball.radius * 2);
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

        const distance = hoop.x - ball.x;
        // Slower meter for closer shots, faster for farther shots
        const meterSpeed = 10 + (distance / canvas.width) * 10; // Base speed + distance modifier

        gameState.shotMeterInterval = setInterval(() => {
            if (gameState.shotPower < 100) {
                gameState.shotPower += 1; // Increment power
                const size = gameState.shotPower;
                shotMeterFill.style.width = `${size}px`;
                shotMeterFill.style.height = `${size}px`;
            } else {
                // Reset if it reaches 100%
                gameState.shotPower = 0;
            }
        }, 20 - meterSpeed); // Interval duration depends on speed
    }

    function releaseShot() {
        if (!gameState.isShooting) return;
        clearInterval(gameState.shotMeterInterval);
        gameState.isShooting = false;
        gameState.isAnimating = true;

        assets.shoot.currentTime = 0;
        assets.shoot.play();

        // Calculate accuracy based on how close shotPower is to 90%
        const targetPower = 90;
        const missFactor = Math.abs(gameState.shotPower - targetPower); // 0 is perfect, higher is worse

        const distance = hoop.x - ball.x;

        // If the shot is within a certain tolerance, it's a success
        const isSuccessful = missFactor < 10; // e.g., power must be between 80 and 100

        ball.vx = distance / 45;

        if (isSuccessful) {
             // Successful shots have a consistent, good trajectory
             ball.vy = -18;
        } else {
            // Unsuccessful shots are penalized based on how far off they were
            ball.vy = -16 + (missFactor * 0.3); // Higher missFactor = weaker vertical shot
        }

        animateShot();
    }

    function animateShot() {
        ball.x += ball.vx;
        ball.y += ball.vy;
        ball.vy += ball.gravity;

        // Collision detection
        const scored = ball.x > hoop.x && ball.x < hoop.x + hoop.width && ball.y > hoop.y && ball.y < hoop.y + 10 && ball.vy > 0;

        if (scored) {
            assets.score.currentTime = 0;
            assets.score.play();
            gameState.scores[`player${gameState.currentPlayer}`] += 2; // Award points
            endTurn();
            return;
        }

        if (ball.y > canvas.height || ball.x > canvas.width) {
            assets.bounce.currentTime = 0;
            assets.bounce.play();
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

        // Clear using original dimensions before transform is applied
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();

        drawCourt();
        drawPlayer();
        drawHoop();

        // Only draw the ball. Its position is updated either by animation or by resetBall at turn end.
        drawBall();

        requestAnimationFrame(gameLoop);
    }

    // --- Event Listeners ---
    window.addEventListener('resize', resizeCanvas);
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
    loadAssets(() => {
        resizeCanvas();
        restartGame();
    });
});
