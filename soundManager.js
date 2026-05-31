/**
 * 声音管理器 - 使用Web Audio API生成游戏音效
 */
class SoundManager {
    constructor() {
        this.audioContext = null;
        this.enabled = true;
        this.initialized = false;
    }

    init() {
        if (this.initialized) return;
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.initialized = true;
        } catch (e) {
            console.warn('Web Audio API not supported');
            this.enabled = false;
        }
    }

    resume() {
        if (this.audioContext && this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
    }

    /**
     * 播放指定频率和时长的声音
     */
    playTone(frequency, duration, type = 'square', volume = 0.3) {
        if (!this.enabled || !this.audioContext) return;
        
        this.resume();
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
        
        gainNode.gain.setValueAtTime(volume, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);
        
        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + duration);
    }

    /**
     * 开始游戏音效
     */
    playStart() {
        if (!this.enabled) return;
        this.playTone(440, 0.1, 'square', 0.2);
        setTimeout(() => this.playTone(554, 0.1, 'square', 0.2), 100);
        setTimeout(() => this.playTone(659, 0.2, 'square', 0.2), 200);
    }

    /**
     * 吃食物音效
     */
    playEat() {
        if (!this.enabled) return;
        this.playTone(523, 0.1, 'square', 0.25);
        setTimeout(() => this.playTone(659, 0.1, 'square', 0.25), 50);
        setTimeout(() => this.playTone(784, 0.15, 'square', 0.25), 100);
    }

    /**
     * 游戏结束音效
     */
    playGameOver() {
        if (!this.enabled) return;
        this.playTone(392, 0.3, 'sawtooth', 0.3);
        setTimeout(() => this.playTone(330, 0.3, 'sawtooth', 0.3), 150);
        setTimeout(() => this.playTone(262, 0.5, 'sawtooth', 0.3), 300);
    }

    /**
     * 移动音效（轻微）
     */
    playMove() {
        if (!this.enabled) return;
        this.playTone(220, 0.03, 'sine', 0.1);
    }

    /**
     * 暂停音效
     */
    playPause() {
        if (!this.enabled) return;
        this.playTone(350, 0.15, 'triangle', 0.2);
    }

    /**
     * 礼花音效
     */
    playFireworks(isAdvanced) {
        if (!this.enabled) return;
        
        if (isAdvanced) {
            // 高级礼花：更丰富的音效
            const frequencies = [523, 659, 784, 880, 1047];
            frequencies.forEach((freq, i) => {
                setTimeout(() => {
                    this.playTone(freq, 0.2, 'sine', 0.3);
                }, i * 80);
            });
            // 添加爆炸声
            setTimeout(() => {
                this.playTone(150, 0.1, 'sawtooth', 0.4);
            }, 100);
            setTimeout(() => {
                this.playTone(200, 0.08, 'sawtooth', 0.3);
            }, 150);
        } else {
            // 基础礼花：简单音效
            const frequencies = [523, 659, 784];
            frequencies.forEach((freq, i) => {
                setTimeout(() => {
                    this.playTone(freq, 0.15, 'sine', 0.25);
                }, i * 100);
            });
        }
    }
}

// 导出单例
const soundManager = new SoundManager();
