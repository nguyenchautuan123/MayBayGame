const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
// Đảm bảo canvas chiếm toàn bộ cửa sổ
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

// ==================== KHAI BÁO CỐ ĐỊNH & HÌNH ẢNH ====================

// --- Tải Hình ảnh ---
function loadImageFrames(sources) {
    return sources.map(src => {
        const img = new Image();
        img.src = src;
        return img;
    });
}

// Tải tất cả hình ảnh
const planeFrames = loadImageFrames(["maybay1.png"]);
const obstacleFrames = loadImageFrames(["chim1.png", "chim2.png", "chim3.png"]);
const fuelFrames = loadImageFrames(["nhienlieu1.png", "nhienlieu2.png", "nhienlieu3.png"]);
const starFrames = loadImageFrames(["star1.png", "star2.png", "star3.png", "star4.png"]);
const bulletFrames = loadImageFrames(["bullet.png"]); // Cần file này
const backgroundImage = loadImageFrames(["background.jpg"])[0];

// --- Tham số cố định ---
const ANIMATION_RATE = 6;
const PLANE_WIDTH = 50;
const PLANE_HEIGHT = 50;
const OBSTACLE_SIZE = 50;
const FUEL_SIZE = 50;
const STAR_SIZE = 50;
const BULLET_SIZE = 15;
const BULLET_SPEED = 8;
const FIRE_RATE_FRAMES = 8;

// ==================== KHAI BÁO TRẠNG THÁI GAME ====================

let globalFrameCounter = 0;
let shootCooldown = 0; 
let score = 0;
let time = 60; // Năng lượng
let isGameOver = false;
let isGameRunning = false;

const keys = {}; // Trạng thái phím

const plane = {
    x: 50, y: canvas.height / 2 - PLANE_HEIGHT / 2,
    width: PLANE_WIDTH, height: PLANE_HEIGHT,
    speed: 4, 
};
let obstacles = [];
let fuels = [];
let stars = [];
let bullets = []; // Mảng đạn

// ==================== HÀM CHUNG: VẼ VÀ VA CHẠM ====================

// Hàm lấy khung hình animation hiện tại
function getCurrentFrame(frames) {
    const totalFrames = frames.length;
    const index = Math.floor(globalFrameCounter / ANIMATION_RATE) % totalFrames;
    return frames[index];
}

// Hàm kiểm tra va chạm AABB
function checkAABBCollision(obj1, width1, height1, obj2, width2, height2) {
    return (
        obj1.x < obj2.x + width2 &&
        obj1.x + width1 > obj2.x &&
        obj1.y < obj2.y + height2 &&
        obj1.y + height1 > obj2.y
    );
}

// ==================== CÁC HÀM TẠO ĐỐI TƯỢNG (SPAWN) ====================

function spawnObject(array, size, minSpeed, maxSpeed) {
    const speed = maxSpeed ? Math.random() * (maxSpeed - minSpeed) + minSpeed : minSpeed;
    const newObject = {
        x: canvas.width,
        y: Math.random() * (canvas.height - size),
        speed: speed,
        size: size
    };
    array.push(newObject);
}

function spawnObstacle() { spawnObject(obstacles, OBSTACLE_SIZE, 3, 5); }
function spawnFuel() { spawnObject(fuels, FUEL_SIZE, 2); }
function spawnStar() { spawnObject(stars, STAR_SIZE, 1); }

// Hàm tạo viên đạn mới
function spawnBullet() {
    const bullet = {
        x: plane.x + plane.width,
        y: plane.y + plane.height / 2 - BULLET_SIZE / 2, // Căn giữa theo chiều dọc
        speed: BULLET_SPEED,
        width: BULLET_SIZE,
        height: BULLET_SIZE,
    };
    bullets.push(bullet);
}

// [MỚI] Hàm kích hoạt các bộ đếm thời gian sinh quái
function startTimers(){
    setInterval(spawnObstacle, 700);
    setInterval(spawnFuel, 5000);
    setInterval(spawnStar, 2500);
}

// [MỚI] Hàm bắt đầu game thực sự
function startGame(){
    isGameRunning = true;
    startTimers();
}

// ==================== VÒNG LẶP GAME (GAME LOOP) ====================

function gameLoop() {
    update();
    draw();

    if (time <= 0 && !isGameOver) {
        endGame(`Hết giờ! Điểm của bạn là: ${score}`);
    } else if (!isGameOver) {
        requestAnimationFrame(gameLoop);
    }
}

// --- Hàm Update ---
function update() {
    // [MỚI] Nếu game chưa chạy hoặc đã thua thì không update logic game
    if (!isGameRunning || isGameOver) return;
    
    updatePlanePosition();
    globalFrameCounter++;
    time -= 1 / 60;
    if (shootCooldown > 0) {
        shootCooldown--;
    }
    if (keys[" "] && shootCooldown <= 0) {
        spawnBullet();
        shootCooldown = FIRE_RATE_FRAMES; // Đặt lại cooldown
    }
    // Di chuyển đạn
    bullets.forEach(b => b.x += b.speed);
    
    checkCollisions();
    
    // Làm gọn việc di chuyển và loại bỏ vật thể
    function updateAndFilter(arr, speedKey, size) {
        arr.forEach(obj => obj.x -= obj[speedKey]);
        // Loại bỏ những vật thể ra khỏi màn hình
        return arr.filter(obj => obj.x + size > 0);
    }

    obstacles = updateAndFilter(obstacles, 'speed', OBSTACLE_SIZE);
    fuels = updateAndFilter(fuels, 'speed', FUEL_SIZE);
    stars = updateAndFilter(stars, 'speed', STAR_SIZE);

    // Loại bỏ đạn ra khỏi màn hình
    bullets = bullets.filter(b => b.x < canvas.width);
}

// --- Hàm Draw ---
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(backgroundImage, 0, 0, canvas.width, canvas.height);

    // [MỚI] Nếu game CHƯA chạy, chỉ vẽ màn hình chào mừng
    if(!isGameRunning){
        ctx.fillStyle = "black";
        ctx.font = "bold 48px Arial";
        ctx.textAlign = "center";
        ctx.fillText("Ấn chuột trái để bắt đầu", canvas.width / 2, canvas.height / 2);

        // Vẽ máy bay ở vị trí chờ (cho đẹp)
        const currentPlaneFrame = getCurrentFrame(planeFrames);
        ctx.drawImage(currentPlaneFrame, plane.x, plane.y, plane.width, plane.height);
        
        // Reset textAlign để không ảnh hưởng các phần vẽ khác sau này
        ctx.textAlign = "start"; 
        return; // Dừng hàm draw tại đây, không vẽ các vật thể khác
    }

    // Lấy khung hình animation hiện tại
    const currentPlaneFrame = getCurrentFrame(planeFrames);
    const currentObstacleFrame = getCurrentFrame(obstacleFrames);
    const currentFuelFrame = getCurrentFrame(fuelFrames);
    const currentStarFrame = getCurrentFrame(starFrames);
    const currentBulletFrame = getCurrentFrame(bulletFrames); // Khung hình đạn

    // Hàm vẽ chung cho các mảng đối tượng
    function drawObjects(arr, frame, size) {
        arr.forEach(obj => {
            ctx.drawImage(frame, obj.x, obj.y, size, size);
        });
    }

    // Vẽ đạn trước
    drawObjects(bullets, currentBulletFrame, BULLET_SIZE); 

    // Vẽ các vật thể khác
    drawObjects(obstacles, currentObstacleFrame, OBSTACLE_SIZE);
    drawObjects(fuels, currentFuelFrame, FUEL_SIZE);
    drawObjects(stars, currentStarFrame, STAR_SIZE);
    
    // Vẽ máy bay
    ctx.drawImage(currentPlaneFrame, plane.x, plane.y, plane.width, plane.height);

    // Vẽ HUD
    ctx.fillStyle = "white"; 
    ctx.font = "24px Arial";
    ctx.fillText(`Điểm: ${score}`, 10, 30);
    ctx.fillText(`Năng lượng: ${Math.round(time)}`, canvas.width - 200, 30);
}

// ==================== HÀM XỬ LÝ KHÁC ====================

function updatePlanePosition() {
    if (keys["ArrowUp"] && plane.y > 0) plane.y -= plane.speed;
    if (keys["ArrowDown"] && plane.y < canvas.height - plane.height) plane.y += plane.speed;
    if (keys["ArrowLeft"] && plane.x > 0) plane.x -= plane.speed;
    if (keys["ArrowRight"] && plane.x < canvas.width - plane.width) plane.x += plane.speed;
}

function checkCollisions() {
    // 1. Va chạm Đạn vs Chướng ngại vật
    bullets = bullets.filter(bullet => {
        let hit = false;
        
        obstacles = obstacles.filter(obstacle => {
            if (checkAABBCollision(bullet, BULLET_SIZE, BULLET_SIZE, obstacle, OBSTACLE_SIZE, OBSTACLE_SIZE)) {
                score += 20; // Thêm điểm khi bắn trúng
                hit = true; 
                return false; // Loại bỏ chướng ngại vật
            }
            return true; 
        });
        
        return !hit; // Giữ lại viên đạn nếu nó chưa trúng vật thể nào
    });
    
    // 2. Va chạm Máy bay vs Chướng ngại vật
    obstacles = obstacles.filter(obstacle => {
        if (checkAABBCollision(plane, plane.width, plane.height, obstacle, OBSTACLE_SIZE, OBSTACLE_SIZE)) {
            endGame(`Thua cuộc! Điểm của bạn là: ${score}`);
            return false;
        }
        return true;
    });

    // 3. Va chạm với Sao
    stars = stars.filter(star => {
        if (checkAABBCollision(plane, plane.width, plane.height, star, STAR_SIZE, STAR_SIZE)) {
            score += 10;
            return false;
        }
        return true;
    });

    // 4. Va chạm với Nhiên liệu
    fuels = fuels.filter(fuel => {
        if (checkAABBCollision(plane, plane.width, plane.height, fuel, FUEL_SIZE, FUEL_SIZE)) {
            time += 10;
            return false;
        }
        return true;
    });
}

function endGame(message) {
    if (isGameOver) return;
    isGameOver = true;
    if (!alert(message)) {
        location.reload();
    }
}

// ==================== XỬ LÝ ĐẦU VÀO ====================

document.addEventListener("keydown", (event) => { 
    keys[event.key] = true;

    // [MỚI] Kiểm tra bắt đầu game
    if (!isGameRunning) {
        startGame();
    }
});

document.addEventListener("mousedown", (event) => {
    if (!isGameRunning) {
        startGame();
    }
});

document.addEventListener("keyup", (event) => { keys[event.key] = false; });

// ==================== KHỞI ĐỘNG GAME ====================

// Bắt đầu vòng lặp chính của game
gameLoop();

// Thiết lập thời gian sinh vật thể
// setInterval(spawnObstacle, 700);
// setInterval(spawnFuel, 5000);
// setInterval(spawnStar, 2500);