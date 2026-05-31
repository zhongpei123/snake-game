/**
 * 粒子类 - 用于礼花特效
 */
class Particle {
    constructor(x, y, color, velocity, life, size) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.vx = velocity.x;
        this.vy = velocity.y;
        this.life = life;
        this.maxLife = life;
        this.size = size;
        this.gravity = 0.1;
    }
    
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += this.gravity;
        this.life--;
        this.size *= 0.99;
    }
    
    draw(ctx) {
        const alpha = this.life / this.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    
    isDead() {
        return this.life <= 0 || this.size < 1;
    }
}

/**
 * 贪吃蛇游戏主逻辑
 */
class SnakeGame {
    constructor() {
        // 画布配置
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.gridSize = 20;
        this.cellCount = 25;
        
        // 设置画布尺寸
        this.canvas.width = this.gridSize * this.cellCount;
        this.canvas.height = this.gridSize * this.cellCount;
        
        // 游戏状态
        this.isRunning = false;
        this.isPaused = false;
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('snakeHighScore')) || 0;
        this.gameSpeed = 1000; // 初始移动速度：1000毫秒/格子
        this.minGameSpeed = 100; // 最小移动间隔，防止速度过快
        this.lastUpdateTime = 0;
        
        // 蛇配置
        this.snake = [];
        this.direction = { x: 1, y: 0 };
        this.nextDirection = { x: 1, y: 0 };
        
        // 食物配置 - 改为数组支持多个豆子
        this.foodItems = []; // 豆子数组
        this.foodCount = 5; // 固定5个豆子
        
        // 彩蛋豆子配置
        this.eggFood = null; // 彩蛋豆子
        this.eggColors = ['#FF6B6B', '#FFE66D', '#4ECDC4']; // 红、黄、蓝
        this.eggColorIndex = 0; // 当前彩蛋颜色索引
        this.eggTimer = null; // 彩蛋颜色切换定时器
        
        // 炸弹配置
        this.bomb = null; // 炸弹
        
        // 成就评语系统
        this.achievements = [
            "Good!", "Great!", "Unbelievable!", "Awesome!", "Excellent!",
            "Amazing!", "Superb!", "Incredible!", "Fantastic!", "Splendid!"
        ];
        this.currentAchievement = null;
        this.achievementDisplayTime = 0;
        
        // 礼花特效相关
        this.particles = [];
        this.foodEatenCount = 0; // 累计吃豆数量
        
        // 长按加速相关
        this.isLongPress = false;
        this.longPressTimer = null;
        this.pressedKey = null;
        
        // 眨眼动画相关
        this.eyeBlinkState = 'open'; // 'open', 'closing', 'closed', 'opening'
        this.eyeBlinkTimer = null;
        this.nextBlinkTime = 0;
        
        // 颜色配置
        this.colors = {
            background: '#f0f0f0',
            grid: '#e0e0e0',
            snake: '#4ecca3',
            snakeHead: '#3db892',
            snakeHeadFast: '#FF6B6B', // 加速时的蛇头颜色
            snakeBody: '#4ecca3',
            food: '#e94560',
            foodInner: '#ff6b8a'
        };
        
        // DOM元素
        this.scoreEl = document.getElementById('score');
        this.highScoreEl = document.getElementById('highScore');
        this.statusEl = document.getElementById('gameStatus');
        this.startBtn = document.getElementById('startBtn');
        this.pauseBtn = document.getElementById('pauseBtn');
        this.restartBtn = document.getElementById('restartBtn');
        
        // 绑定事件
        this.bindEvents();
        
        // 初始化显示
        this.updateScore();
        this.highScoreEl.textContent = this.highScore;
        this.draw(); // 初始绘制
    }

    /**
     * 绑定所有事件监听
     */
    bindEvents() {
        // 键盘控制
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
        document.addEventListener('keyup', (e) => this.handleKeyUp(e));
        
        // 按钮控制
        this.startBtn.addEventListener('click', () => this.start());
        this.pauseBtn.addEventListener('click', () => this.togglePause());
        this.restartBtn.addEventListener('click', () => this.restart());
        
        // 初始化声音（需要用户交互）
        document.addEventListener('click', () => soundManager.init(), { once: true });
        document.addEventListener('keydown', () => soundManager.init(), { once: true });
    }

    /**
     * 处理键盘抬起事件（用于长按加速）
     */
    handleKeyUp(e) {
        const keyMap = {
            'ArrowUp': true,
            'ArrowDown': true,
            'ArrowLeft': true,
            'ArrowRight': true,
            'w': true, 'W': true,
            's': true, 'S': true,
            'a': true, 'A': true,
            'd': true, 'D': true
        };
        
        if (keyMap[e.key] && this.pressedKey === e.key) {
            // 清除长按计时器
            if (this.longPressTimer) {
                clearTimeout(this.longPressTimer);
                this.longPressTimer = null;
            }
            // 恢复正常速度
            this.isLongPress = false;
            this.pressedKey = null;
        }
    }

    /**
     * 创建礼花特效
     * @param {boolean} isAdvanced - 是否为高级礼花（100个豆子）
     */
    createFireworks(isAdvanced = false) {
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        
        // 基础礼花50个粒子，高级礼花75个（增加50%）
        const particleCount = isAdvanced ? 75 : 50;
        const colors = isAdvanced ? 
            ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8'] :
            ['#FF6B6B', '#4ECDC4', '#FFEAA7', '#DDA0DD'];
        
        for (let i = 0; i < particleCount; i++) {
            const angle = (Math.PI * 2 * i) / particleCount;
            const speed = isAdvanced ? (3 + Math.random() * 5) : (2 + Math.random() * 3);
            const velocity = {
                x: Math.cos(angle) * speed,
                y: Math.sin(angle) * speed
            };
            const color = colors[Math.floor(Math.random() * colors.length)];
            const life = isAdvanced ? (60 + Math.floor(Math.random() * 40)) : (40 + Math.floor(Math.random() * 20));
            const size = isAdvanced ? (4 + Math.random() * 4) : (3 + Math.random() * 3);
            
            this.particles.push(new Particle(centerX, centerY, color, velocity, life, size));
        }
        
        // 如果是高级礼花，再添加一些从边缘向中心扩散的粒子
        if (isAdvanced) {
            for (let i = 0; i < 25; i++) {
                const side = Math.floor(Math.random() * 4);
                let x, y;
                switch (side) {
                    case 0: x = Math.random() * this.canvas.width; y = 0; break;
                    case 1: x = this.canvas.width; y = Math.random() * this.canvas.height; break;
                    case 2: x = Math.random() * this.canvas.width; y = this.canvas.height; break;
                    case 3: x = 0; y = Math.random() * this.canvas.height; break;
                }
                const angle = Math.atan2(centerY - y, centerX - x);
                const speed = 2 + Math.random() * 3;
                const velocity = {
                    x: Math.cos(angle) * speed,
                    y: Math.sin(angle) * speed
                };
                const color = colors[Math.floor(Math.random() * colors.length)];
                
                this.particles.push(new Particle(x, y, color, velocity, 80 + Math.floor(Math.random() * 40), 3 + Math.random() * 3));
            }
        }
        
        // 播放礼花音效
        soundManager.playFireworks(isAdvanced);
    }

    /**
     * 更新粒子系统
     */
    updateParticles() {
        this.particles = this.particles.filter(p => !p.isDead());
        this.particles.forEach(p => p.update());
    }

    /**
     * 绘制粒子
     */
    drawParticles() {
        this.particles.forEach(p => p.draw(this.ctx));
    }

    /**
     * 处理键盘事件
     */
    handleKeyDown(e) {
        // 方向键或WASD控制
        const keyMap = {
            'ArrowUp': { x: 0, y: -1 },
            'ArrowDown': { x: 0, y: 1 },
            'ArrowLeft': { x: -1, y: 0 },
            'ArrowRight': { x: 1, y: 0 },
            'w': { x: 0, y: -1 },
            'W': { x: 0, y: -1 },
            's': { x: 0, y: 1 },
            'S': { x: 0, y: 1 },
            'a': { x: -1, y: 0 },
            'A': { x: -1, y: 0 },
            'd': { x: 1, y: 0 },
            'D': { x: 1, y: 0 }
        };
        
        if (keyMap[e.key]) {
            e.preventDefault();
            const newDir = keyMap[e.key];
            // 防止180度转向
            if (newDir.x !== -this.direction.x || newDir.y !== -this.direction.y) {
                this.nextDirection = newDir;
                // 切换方向时重置长按状态
                if (this.pressedKey !== e.key) {
                    if (this.longPressTimer) {
                        clearTimeout(this.longPressTimer);
                        this.longPressTimer = null;
                    }
                    this.isLongPress = false;
                    this.pressedKey = e.key;
                    // 重新开始计时
                    this.startLongPressTimer(e.key);
                }
            }
        }
        
        // 空格键暂停/开始
        if (e.key === ' ' || e.code === 'Space') {
            e.preventDefault();
            if (this.isRunning) {
                // 如果游戏正在运行，切换暂停状态
                this.togglePause();
            } else if (!this.startBtn.disabled) {
                // 如果游戏未运行且开始按钮可用，启动游戏
                this.start();
            }
        }
    }

    /**
     * 开始长按计时器（300ms后触发加速）
     */
    startLongPressTimer(key) {
        if (this.longPressTimer) {
            clearTimeout(this.longPressTimer);
        }
        this.longPressTimer = setTimeout(() => {
            if (this.isRunning && !this.isPaused && this.pressedKey === key) {
                this.isLongPress = true;
            }
        }, 300);
    }

    /**
     * 开始游戏
     */
    start() {
        if (this.isRunning) return;
        
        soundManager.init();
        soundManager.playStart();
        
        this.resetGame();
        this.isRunning = true;
        this.isPaused = false;
        this.updateStatus('playing', '游戏进行中...');
        this.startBtn.disabled = true;
        this.pauseBtn.disabled = false;
        
        this.lastUpdateTime = performance.now();
        requestAnimationFrame((time) => this.gameLoop(time));
    }

    /**
     * 切换暂停状态
     */
    togglePause() {
        if (!this.isRunning) return;
        
        this.isPaused = !this.isPaused;
        
        if (this.isPaused) {
            soundManager.playPause();
            this.updateStatus('paused', '游戏暂停中');
            this.pauseBtn.textContent = '继续';
        } else {
            this.updateStatus('playing', '游戏进行中...');
            this.pauseBtn.textContent = '暂停';
            this.lastUpdateTime = performance.now();
            requestAnimationFrame((time) => this.gameLoop(time));
        }
    }

    /**
     * 重新开始游戏
     */
    restart() {
        this.isRunning = false;
        this.isPaused = false;
        this.resetGame();
        this.updateStatus('', '按 开始游戏 或 空格键 开始');
        this.startBtn.disabled = false;
        this.pauseBtn.disabled = true;
        this.pauseBtn.textContent = '暂停';
        this.draw();
    }

    /**
     * 重置游戏状态
     */
    resetGame() {
        // 初始化蛇在中间位置
        const startX = Math.floor(this.cellCount / 2);
        const startY = Math.floor(this.cellCount / 2);
        this.snake = [
            { x: startX, y: startY },
            { x: startX - 1, y: startY },
            { x: startX - 2, y: startY }
        ];
        
        this.direction = { x: 1, y: 0 };
        this.nextDirection = { x: 1, y: 0 };
        this.score = 0;
        this.foodEatenCount = 0; // 重置累计吃豆计数
        this.gameSpeed = 1000; // 重置为初始速度
        
        // 重置粒子系统
        this.particles = [];
        
        // 重置长按加速状态
        this.isLongPress = false;
        if (this.longPressTimer) {
            clearTimeout(this.longPressTimer);
            this.longPressTimer = null;
        }
        this.pressedKey = null;
        
        // 重置眨眼动画状态
        this.eyeBlinkState = 'open';
        this.nextBlinkTime = performance.now() + (3000 + Math.random() * 2000);
        
        // 重置彩蛋豆子状态
        this.eggFood = null;
        this.eggColorIndex = 0;
        if (this.eggTimer) {
            clearInterval(this.eggTimer);
            this.eggTimer = null;
        }
        
        // 重置炸弹状态
        this.bomb = null;
        
        // 重置成就评语状态
        this.currentAchievement = null;
        this.achievementDisplayTime = 0;
        
        this.updateScore();
        this.spawnFood(); // 生成5个豆子、彩蛋和炸弹
    }

    /**
     * 生成食物
     */
    /**
     * 生成豆子 - 确保5个豆子分布均匀且不与蛇重叠
     */
    spawnFood() {
        // 清空现有食物
        this.foodItems = [];
        
        // 将地图分成5个区域，确保豆子分布相对均匀
        const regionSize = this.cellCount / 3; // 简化为3x3网格，取其中5个区域
        
        for (let i = 0; i < this.foodCount; i++) {
            let attempts = 0;
            let newFood;
            
            do {
                // 尝试在不同区域生成
                const regionRow = Math.floor(i / 3);
                const regionCol = i % 3;
                
                const minX = regionCol * Math.ceil(regionSize);
                const maxX = Math.min((regionCol + 1) * Math.ceil(regionSize), this.cellCount);
                const minY = regionRow * Math.ceil(regionSize);
                const maxY = Math.min((regionRow + 1) * Math.ceil(regionSize), this.cellCount);
                
                newFood = {
                    x: Math.floor(Math.random() * (maxX - minX)) + minX,
                    y: Math.floor(Math.random() * (maxY - minY)) + minY
                };
                
                attempts++;
                
                // 如果尝试次数过多，放宽限制
                if (attempts > 50) {
                    newFood = {
                        x: Math.floor(Math.random() * this.cellCount),
                        y: Math.floor(Math.random() * this.cellCount)
                    };
                }
                
            } while (this.isFoodOnSnake(newFood) || this.isFoodOnOtherFoods(newFood));
            
            this.foodItems.push(newFood);
        }
        
        // 生成彩蛋豆子
        this.spawnEggFood();
        
        // 生成炸弹
        this.spawnBomb();
        
        // 启动彩蛋颜色切换定时器
        this.startEggTimer();
    }

    /**
     * 生成彩蛋豆子
     */
    spawnEggFood() {
        let attempts = 0;
        let newEgg;
        
        do {
            newEgg = {
                x: Math.floor(Math.random() * this.cellCount),
                y: Math.floor(Math.random() * this.cellCount)
            };
            
            attempts++;
            
            // 如果尝试次数过多，放宽限制
            if (attempts > 100) {
                break;
            }
            
        } while (this.isFoodOnSnake(newEgg) || 
                 this.isFoodOnOtherFoods(newEgg) || 
                 this.isEggOnBomb(newEgg));
        
        this.eggFood = newEgg;
        this.eggColorIndex = 0;
    }

    /**
     * 生成炸弹
     */
    spawnBomb() {
        let attempts = 0;
        let newBomb;
        
        do {
            newBomb = {
                x: Math.floor(Math.random() * this.cellCount),
                y: Math.floor(Math.random() * this.cellCount)
            };
            
            attempts++;
            
            // 如果尝试次数过多，放宽限制
            if (attempts > 100) {
                break;
            }
            
        } while (this.isFoodOnSnake(newBomb) || 
                 this.isFoodOnOtherFoods(newBomb) || 
                 (this.eggFood && this.isBombOnEgg(newBomb)));
        
        this.bomb = newBomb;
    }

    /**
     * 检查彩蛋是否与炸弹重叠
     */
    isEggOnBomb(egg) {
        return this.bomb && this.bomb.x === egg.x && this.bomb.y === egg.y;
    }

    /**
     * 检查炸弹是否与彩蛋重叠
     */
    isBombOnEgg(bomb) {
        return this.eggFood && this.eggFood.x === bomb.x && this.eggFood.y === bomb.y;
    }

    /**
     * 启动彩蛋颜色切换定时器
     */
    startEggTimer() {
        if (this.eggTimer) {
            clearInterval(this.eggTimer);
        }
        
        this.eggTimer = setInterval(() => {
            if (this.isRunning && !this.isPaused && this.eggFood) {
                this.eggColorIndex = (this.eggColorIndex + 1) % this.eggColors.length;
            }
        }, 300); // 每0.3秒切换颜色
    }

    /**
     * 检查豆子是否与蛇重叠
     */
    isFoodOnSnake(food) {
        return this.snake.some(segment => segment.x === food.x && segment.y === food.y);
    }

    /**
     * 检查豆子是否与其他豆子重叠
     */
    isFoodOnOtherFoods(food) {
        return this.foodItems.some(item => item.x === food.x && item.y === food.y);
    }

    /**
     * 游戏主循环
     */
    gameLoop(currentTime) {
        if (!this.isRunning || this.isPaused) return;
        
        // 计算当前速度（考虑长按加速）
        const currentSpeed = this.isLongPress ? this.gameSpeed / 2 : this.gameSpeed;
        const deltaTime = currentTime - this.lastUpdateTime;
        
        if (deltaTime >= currentSpeed) {
            this.update();
            this.lastUpdateTime = currentTime;
        }
        
        // 更新粒子系统
        this.updateParticles();
        
        // 更新眨眼动画
        this.updateBlink(currentTime);
        
        this.draw();
        requestAnimationFrame((time) => this.gameLoop(time));
    }

    /**
     * 更新眨眼动画状态
     */
    updateBlink(currentTime) {
        // 如果眼睛是睁开状态且到了眨眼时间
        if (this.eyeBlinkState === 'open' && currentTime >= this.nextBlinkTime) {
            this.startBlink();
        }
    }

    /**
     * 开始眨眼动画
     */
    startBlink() {
        this.eyeBlinkState = 'closing';
        
        // 300ms闭合
        setTimeout(() => {
            if (this.isRunning && !this.isPaused) {
                this.eyeBlinkState = 'closed';
                
                // 眼睛闭合状态持续100ms
                setTimeout(() => {
                    if (this.isRunning && !this.isPaused) {
                        this.eyeBlinkState = 'opening';
                        
                        // 300ms张开
                        setTimeout(() => {
                            if (this.isRunning && !this.isPaused) {
                                this.eyeBlinkState = 'open';
                                // 设置下次眨眼时间（3-5秒随机）
                                this.nextBlinkTime = performance.now() + (3000 + Math.random() * 2000);
                            }
                        }, 300);
                    }
                }, 100);
            }
        }, 300);
    }

    /**
     * 更新游戏逻辑
     */
    update() {
        // 应用下一个方向
        this.direction = { ...this.nextDirection };
        
        // 计算新头部位置
        const head = this.snake[0];
        let newHeadX = head.x + this.direction.x;
        let newHeadY = head.y + this.direction.y;
        
        // 穿墙效果 - 从另一边出现
        if (newHeadX < 0) newHeadX = this.cellCount - 1;
        if (newHeadX >= this.cellCount) newHeadX = 0;
        if (newHeadY < 0) newHeadY = this.cellCount - 1;
        if (newHeadY >= this.cellCount) newHeadY = 0;
        
        const newHead = {
            x: newHeadX,
            y: newHeadY
        };
        
        // 碰撞检测 - 撞自己（排除新头部位置）
        const otherSegments = this.snake.slice(1);
        if (otherSegments.some(segment => segment.x === newHead.x && segment.y === newHead.y)) {
            this.gameOver();
            return;
        }
        
        // 碰撞检测 - 撞炸弹
        if (this.bomb && this.bomb.x === newHead.x && this.bomb.y === newHead.y) {
            this.gameOver();
            return;
        }
        
        // 移动蛇
        this.snake.unshift(newHead);
        
        // 检查是否吃到彩蛋豆子
        if (this.eggFood && this.eggFood.x === newHead.x && this.eggFood.y === newHead.y) {
            // 彩蛋豆子：100分奖励，增加10节长度
            this.score += 100;
            this.foodEatenCount += 10; // 相当于吃了10个普通豆子
            this.updateScore();
            soundManager.playEat();
            
            // 增加10节长度（不弹出尾部）
            for (let i = 0; i < 10; i++) {
                this.snake.push({ ...this.snake[this.snake.length - 1] });
            }
            
            // 重新生成彩蛋豆子
            this.spawnEggFood();
            
            // 速度增加
            this.gameSpeed *= 0.9; // 彩蛋豆子加速更明显
            
            // 触发高级礼花
            this.createFireworks(true);
            
            // 显示成就评语
            this.showAchievement();
            
            return; // 直接返回，不执行后续逻辑
        }
        
        // 检查是否吃到普通豆子（遍历所有豆子）
        let ateFood = false;
        const eatenFoodIndex = this.foodItems.findIndex(
            food => food.x === newHead.x && food.y === newHead.y
        );
        
        if (eatenFoodIndex !== -1) {
            this.score += 10;
            this.foodEatenCount++; // 累计吃豆数量
            this.updateScore();
            soundManager.playEat();
            
            // 移除被吃掉的豆子
            this.foodItems.splice(eatenFoodIndex, 1);
            ateFood = true;
            
            // 如果所有豆子都被吃掉了，重新生成5个豆子
            if (this.foodItems.length === 0) {
                this.spawnFood();
            }
            
            // 每吃一个豆子，速度增加 1%（即移动间隔减少 1%）
            this.gameSpeed *= 0.99;
            
            // 边界检查：确保速度不会小于最小移动间隔
            if (this.gameSpeed < this.minGameSpeed) {
                this.gameSpeed = this.minGameSpeed;
            }
            
            // 检查是否达到礼花触发条件（使用累计吃豆数量）
            if (this.foodEatenCount % 100 === 0) {
                // 每100个豆子触发高级礼花
                this.createFireworks(true);
            } else if (this.foodEatenCount % 10 === 0) {
                // 每10个豆子触发基础礼花并显示成就评语
                this.createFireworks(false);
                this.showAchievement();
            }
        } else {
            this.snake.pop();
        }
    }

    /**
     * 显示成就评语
     */
    showAchievement() {
        // 随机选择一个评语
        const randomIndex = Math.floor(Math.random() * this.achievements.length);
        this.currentAchievement = this.achievements[randomIndex];
        this.achievementDisplayTime = performance.now() + 2000; // 显示2秒
    }

    /**
     * 游戏结束
     */
    gameOver() {
        this.isRunning = false;
        soundManager.playGameOver();
        
        // 更新最高分
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('snakeHighScore', this.highScore);
            this.highScoreEl.textContent = this.highScore;
        }
        
        this.updateStatus('gameover', '游戏结束! 得分: ' + this.score + ' 按重新开始再玩');
        this.startBtn.disabled = false;
        this.pauseBtn.disabled = true;
    }

    /**
     * 更新分数显示
     */
    updateScore() {
        this.scoreEl.textContent = this.score;
    }

    /**
     * 更新游戏状态显示
     */
    updateStatus(className, text) {
        this.statusEl.className = 'status ' + className;
        this.statusEl.textContent = text;
    }

    /**
     * 绘制游戏画面
     */
    draw() {
        const ctx = this.ctx;
        const gs = this.gridSize;
        
        // 清空画布
        ctx.fillStyle = this.colors.background;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // 绘制网格（可选，美化用）
        ctx.strokeStyle = this.colors.grid;
        ctx.lineWidth = 0.5;
        for (let i = 0; i <= this.cellCount; i++) {
            ctx.beginPath();
            ctx.moveTo(i * gs, 0);
            ctx.lineTo(i * gs, this.canvas.height);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i * gs);
            ctx.lineTo(this.canvas.width, i * gs);
            ctx.stroke();
        }
        
        // 绘制食物
        this.drawFood();
        
        // 绘制彩蛋豆子
        this.drawEggFood();
        
        // 绘制炸弹
        this.drawBomb();
        
        // 绘制蛇
        this.drawSnake();
        
        // 绘制粒子（礼花特效）
        this.drawParticles();
        
        // 绘制成就评语
        this.drawAchievement();
    }

    /**
     * 绘制食物
     */
    /**
     * 绘制所有豆子
     */
    drawFood() {
        const ctx = this.ctx;
        const gs = this.gridSize;
        
        // 遍历所有豆子并绘制
        this.foodItems.forEach(food => {
            const x = food.x * gs;
            const y = food.y * gs;
            
            // 绘制圆形食物
            ctx.fillStyle = this.colors.food;
            ctx.beginPath();
            ctx.arc(x + gs / 2, y + gs / 2, gs / 2 - 2, 0, Math.PI * 2);
            ctx.fill();
            
            // 食物高光
            ctx.fillStyle = this.colors.foodInner;
            ctx.beginPath();
            ctx.arc(x + gs / 2 - 3, y + gs / 2 - 3, gs / 4, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    /**
     * 绘制彩蛋豆子
     */
    drawEggFood() {
        if (!this.eggFood) return;
        
        const ctx = this.ctx;
        const gs = this.gridSize;
        const x = this.eggFood.x * gs;
        const y = this.eggFood.y * gs;
        const currentColor = this.eggColors[this.eggColorIndex];
        
        // 绘制彩蛋豆子（带发光效果）
        ctx.save();
        
        // 外层光晕
        const gradient = ctx.createRadialGradient(
            x + gs / 2, y + gs / 2, 0,
            x + gs / 2, y + gs / 2, gs
        );
        gradient.addColorStop(0, currentColor);
        gradient.addColorStop(0.5, currentColor + '80');
        gradient.addColorStop(1, 'transparent');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x + gs / 2, y + gs / 2, gs, 0, Math.PI * 2);
        ctx.fill();
        
        // 主体
        ctx.fillStyle = currentColor;
        ctx.beginPath();
        ctx.arc(x + gs / 2, y + gs / 2, gs / 2 - 2, 0, Math.PI * 2);
        ctx.fill();
        
        // 高光
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.beginPath();
        ctx.arc(x + gs / 2 - 3, y + gs / 2 - 3, gs / 4, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }

    /**
     * 绘制炸弹
     */
    drawBomb() {
        if (!this.bomb) return;
        
        const ctx = this.ctx;
        const gs = this.gridSize;
        const x = this.bomb.x * gs;
        const y = this.bomb.y * gs;
        
        // 绘制炸弹
        ctx.save();
        
        // 炸弹主体（黑色圆形）
        ctx.fillStyle = '#2d2d2d';
        ctx.beginPath();
        ctx.arc(x + gs / 2, y + gs / 2, gs / 2 - 2, 0, Math.PI * 2);
        ctx.fill();
        
        // 炸弹阴影
        ctx.fillStyle = '#1a1a1a';
        ctx.beginPath();
        ctx.arc(x + gs / 2 + 2, y + gs / 2 + 2, gs / 2 - 3, 0, Math.PI * 2);
        ctx.fill();
        
        // 炸弹引线
        ctx.strokeStyle = '#8B4513';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + gs / 2, y + 2);
        ctx.lineTo(x + gs / 2 + 3, y - 5);
        ctx.stroke();
        
        // 引线火花
        ctx.fillStyle = '#FF6B35';
        ctx.beginPath();
        ctx.arc(x + gs / 2 + 4, y - 6, 3, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }

    /**
     * 绘制成就评语
     */
    drawAchievement() {
        if (!this.currentAchievement || performance.now() > this.achievementDisplayTime) {
            this.currentAchievement = null;
            return;
        }
        
        const ctx = this.ctx;
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 3;
        
        // 计算透明度（渐入渐出效果）
        const elapsed = this.achievementDisplayTime - performance.now();
        let alpha = 1;
        if (elapsed < 500) {
            alpha = elapsed / 500; // 渐出
        } else if (elapsed > 1500) {
            alpha = (2000 - elapsed) / 500; // 渐入
        }
        
        ctx.save();
        ctx.globalAlpha = alpha;
        
        // 背景光晕
        const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, 100);
        gradient.addColorStop(0, 'rgba(255, 215, 0, 0.3)');
        gradient.addColorStop(1, 'transparent');
        ctx.fillStyle = gradient;
        ctx.fillRect(centerX - 100, centerY - 50, 200, 100);
        
        // 文字
        ctx.font = 'bold 36px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        // 文字阴影
        ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 2;
        
        // 渐变色文字
        const textGradient = ctx.createLinearGradient(centerX - 80, centerY, centerX + 80, centerY);
        textGradient.addColorStop(0, '#FFD700');
        textGradient.addColorStop(0.5, '#FFA500');
        textGradient.addColorStop(1, '#FFD700');
        
        ctx.fillStyle = textGradient;
        ctx.fillText(this.currentAchievement, centerX, centerY);
        
        ctx.restore();
    }

    /**
     * 绘制蛇
     */
    drawSnake() {
        const ctx = this.ctx;
        const gs = this.gridSize;
        
        this.snake.forEach((segment, index) => {
            const x = segment.x * gs;
            const y = segment.y * gs;
            
            // 蛇身渐变效果
            if (index === 0) {
                // 头部 - 根据加速状态选择颜色
                ctx.fillStyle = this.isLongPress ? this.colors.snakeHeadFast : this.colors.snakeHead;
                
                // 如果是加速状态，添加速度线效果
                if (this.isLongPress) {
                    this.drawSpeedLines(x, y, gs);
                }
            } else {
                // 身体渐变
                const alpha = 1 - (index / this.snake.length) * 0.5;
                ctx.fillStyle = `rgba(78, 204, 163, ${alpha})`;
            }
            
            // 绘制圆角矩形
            this.roundRect(x + 1, y + 1, gs - 2, gs - 2, 5);
            
            // 绘制眼睛（仅头部）
            if (index === 0) {
                this.drawEyes(x, y, gs);
            }
        });
    }

    /**
     * 绘制速度线效果（加速时显示）
     */
    drawSpeedLines(x, y, gs) {
        const ctx = this.ctx;
        ctx.strokeStyle = 'rgba(255, 107, 107, 0.6)';
        ctx.lineWidth = 2;
        
        // 根据移动方向绘制速度线
        const tailX = x - this.direction.x * gs;
        const tailY = y - this.direction.y * gs;
        
        for (let i = 0; i < 3; i++) {
            const offsetX = (Math.random() - 0.5) * gs * 0.6;
            const offsetY = (Math.random() - 0.5) * gs * 0.6;
            ctx.beginPath();
            ctx.moveTo(x + gs / 2 + offsetX * 0.3, y + gs / 2 + offsetY * 0.3);
            ctx.lineTo(tailX + gs / 2 + offsetX, tailY + gs / 2 + offsetY);
            ctx.stroke();
        }
    }

    /**
     * 绘制蛇眼（带眨眼动画）
     */
    drawEyes(x, y, gs) {
        const ctx = this.ctx;
        const eyeSize = 3;
        const eyeOffset = 5;
        
        // 根据方向调整眼睛位置
        let eye1X, eye1Y, eye2X, eye2Y;
        
        if (this.direction.x === 1) { // 右
            eye1X = x + gs - eyeOffset; eye1Y = y + eyeOffset;
            eye2X = x + gs - eyeOffset; eye2Y = y + gs - eyeOffset;
        } else if (this.direction.x === -1) { // 左
            eye1X = x + eyeOffset; eye1Y = y + eyeOffset;
            eye2X = x + eyeOffset; eye2Y = y + gs - eyeOffset;
        } else if (this.direction.y === -1) { // 上
            eye1X = x + eyeOffset; eye1Y = y + eyeOffset;
            eye2X = x + gs - eyeOffset; eye2Y = y + eyeOffset;
        } else { // 下
            eye1X = x + eyeOffset; eye1Y = y + gs - eyeOffset;
            eye2X = x + gs - eyeOffset; eye2Y = y + gs - eyeOffset;
        }
        
        // 计算眨眼动画的眼睛高度缩放比例
        let eyeScale = 1;
        if (this.eyeBlinkState === 'closing') {
            // 正在闭合，从1变为0
            // 由于我们使用setTimeout，这里简化处理，使用状态判断
            eyeScale = 0.3;
        } else if (this.eyeBlinkState === 'closed') {
            // 完全闭合
            eyeScale = 0;
        } else if (this.eyeBlinkState === 'opening') {
            // 正在张开，从0变为1
            eyeScale = 0.7;
        }
        
        // 绘制眼白
        ctx.fillStyle = '#fff';
        const eyeWidth = eyeSize * 2;
        const eyeHeight = eyeSize * 2 * eyeScale;
        
        // 左眼
        ctx.beginPath();
        ctx.ellipse(eye1X, eye1Y, eyeWidth / 2, eyeHeight / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 右眼
        ctx.beginPath();
        ctx.ellipse(eye2X, eye2Y, eyeWidth / 2, eyeHeight / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 如果眼睛不是完全闭合，绘制瞳孔
        if (eyeScale > 0) {
            ctx.fillStyle = '#333';
            const pupilSize = eyeSize * 0.6;
            
            ctx.beginPath();
            ctx.arc(eye1X, eye1Y, pupilSize, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(eye2X, eye2Y, pupilSize, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    /**
     * 绘制圆角矩形
     */
    roundRect(x, y, width, height, radius) {
        const ctx = this.ctx;
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + width - radius, y);
        ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
        ctx.lineTo(x + width, y + height - radius);
        ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        ctx.lineTo(x + radius, y + height);
        ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
        ctx.fill();
    }
}

// 页面加载完成后初始化游戏
document.addEventListener('DOMContentLoaded', () => {
    new SnakeGame();
});
