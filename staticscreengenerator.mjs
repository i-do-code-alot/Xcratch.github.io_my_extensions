
const EXTENSION_ID = 'xcxStaticScreenGenerator';
const EXTENSION_NAME = 'Static Screen Generator';

const EXTENSION_URL = 'https://raw.githubusercontent.com/i-do-code-alot/Xcratch.github.io_my_extensions/94b6bdd808a7b0e81f841656a3e7fe7bce732522/staticscreengenerator.mjs';

const DEFAULT_WIDTH = 480;
const DEFAULT_HEIGHT = 360;

class ExtensionBlocks {
    constructor(runtime) {
        this.runtime = runtime;

        this.width = DEFAULT_WIDTH;
        this.height = DEFAULT_HEIGHT;
        this.speed = 100;
        this.density = 50;
        this.pixelSize = 1;

        this.timer = null;

        this.targetId = null;
        this.staticCostumeIndex = -1;
        this.originalCostumeIndex = -1;

        this.staticCanvas = null;
        this.staticContext = null;
    }

    getInfo() {
        return {
            id: EXTENSION_ID,
            name: EXTENSION_NAME,

            color1: '#555555',
            color2: '#333333',
            color3: '#222222',

            blocks: [
                {
                    opcode: 'startStatic',
                    blockType: 'command',
                    text: 'start static screen'
                },
                {
                    opcode: 'stopStatic',
                    blockType: 'command',
                    text: 'stop static screen'
                },
                {
                    opcode: 'restoreCostume',
                    blockType: 'command',
                    text: 'restore original costume'
                },
                {
                    opcode: 'setWidth',
                    blockType: 'command',
                    text: 'set static width to [WIDTH]',
                    arguments: {
                        WIDTH: {
                            type: 'number',
                            defaultValue: 480
                        }
                    }
                },
                {
                    opcode: 'setHeight',
                    blockType: 'command',
                    text: 'set static height to [HEIGHT]',
                    arguments: {
                        HEIGHT: {
                            type: 'number',
                            defaultValue: 360
                        }
                    }
                },
                {
                    opcode: 'setSpeed',
                    blockType: 'command',
                    text: 'set static speed to [SPEED] ms',
                    arguments: {
                        SPEED: {
                            type: 'number',
                            defaultValue: 100
                        }
                    }
                },
                {
                    opcode: 'setDensity',
                    blockType: 'command',
                    text: 'set white pixel density to [DENSITY] %',
                    arguments: {
                        DENSITY: {
                            type: 'number',
                            defaultValue: 50
                        }
                    }
                },
                {
                    opcode: 'setPixelSize',
                    blockType: 'command',
                    text: 'set static pixel size to [SIZE]',
                    arguments: {
                        SIZE: {
                            type: 'number',
                            defaultValue: 1
                        }
                    }
                },
                {
                    opcode: 'setFullscreen',
                    blockType: 'command',
                    text: 'set static size to fullscreen'
                }
            ]
        };
    }

    // Gets the currently selected sprite.
    getTarget() {
        const target = this.runtime.getEditingTarget();

        if (!target || target.isStage) {
            return null;
        }

        return target;
    }

    // Gets the sprite currently being animated.
    getAnimatedTarget() {
        if (!this.targetId) {
            return null;
        }

        if (typeof this.runtime.getTargetById === 'function') {
            const target = this.runtime.getTargetById(this.targetId);

            if (target && !target.isStage) {
                return target;
            }
        }

        if (Array.isArray(this.runtime.targets)) {
            return this.runtime.targets.find(
                target => target.id === this.targetId && !target.isStage
            ) || null;
        }

        return null;
    }

    clamp(value, minimum, maximum) {
        if (!Number.isFinite(value)) {
            return minimum;
        }

        return Math.max(minimum, Math.min(maximum, value));
    }

    setWidth(args) {
        this.width = this.clamp(
            Math.round(Number(args.WIDTH)),
            1,
            DEFAULT_WIDTH
        );
    }

    setHeight(args) {
        this.height = this.clamp(
            Math.round(Number(args.HEIGHT)),
            1,
            DEFAULT_HEIGHT
        );
    }

    setSpeed(args) {
        this.speed = this.clamp(
            Number(args.SPEED),
            1,
            10000
        );

        if (this.timer !== null) {
            const target = this.getAnimatedTarget();

            this.stopStatic();

            if (target) {
                this.startTimer();
            }
        }
    }

    setDensity(args) {
        this.density = this.clamp(
            Number(args.DENSITY),
            0,
            100
        );
    }

    setPixelSize(args) {
        this.pixelSize = this.clamp(
            Math.round(Number(args.SIZE)),
            1,
            100
        );
    }

    setFullscreen() {
        this.width = DEFAULT_WIDTH;
        this.height = DEFAULT_HEIGHT;
    }

    // Creates or resizes the drawing canvas.
    createCanvas() {
        if (!this.staticCanvas) {
            this.staticCanvas = document.createElement('canvas');
        }

        this.staticCanvas.width = this.width;
        this.staticCanvas.height = this.height;

        this.staticContext = this.staticCanvas.getContext('2d');

        return Boolean(this.staticContext);
    }

    // Draws one frame of black-and-white TV static.
    drawStatic() {
        if (
            !this.staticCanvas ||
            !this.staticContext ||
            this.staticCanvas.width !== this.width ||
            this.staticCanvas.height !== this.height
        ) {
            if (!this.createCanvas()) {
                return false;
            }
        }

        const context = this.staticContext;
        const size = this.pixelSize;

        context.fillStyle = '#000000';
        context.fillRect(0, 0, this.width, this.height);

        for (let y = 0; y < this.height; y += size) {
            for (let x = 0; x < this.width; x += size) {
                const isWhite = Math.random() * 100 < this.density;

                context.fillStyle = isWhite
                    ? '#FFFFFF'
                    : '#000000';

                context.fillRect(
                    x,
                    y,
                    Math.min(size, this.width - x),
                    Math.min(size, this.height - y)
                );
            }
        }

        return true;
    }

    // Converts a PNG data URL into bytes for Scratch storage.
    dataURLToBytes(dataURL) {
        const base64 = dataURL.split(',')[1];
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);

        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }

        return bytes;
    }

    // Creates the static costume or updates the existing one.
    createCostume(target) {
        if (!target || target.isStage) {
            return false;
        }

        const storage = this.runtime.storage;

        if (!storage || typeof storage.createAsset !== 'function') {
            console.error(
                'Static Screen Generator: Scratch storage API unavailable.'
            );
            return false;
        }

        if (!this.drawStatic()) {
            return false;
        }

        const dataURL = this.staticCanvas.toDataURL('image/png');
        const bytes = this.dataURLToBytes(dataURL);

        const asset = storage.createAsset(
            'ImageBitmap',
            'png',
            bytes,
            null,
            true
        );

        const costume = {
            name: 'Static Screen',
            asset: asset,
            dataFormat: 'png',
            rotationCenterX: this.width / 2,
            rotationCenterY: this.height / 2,
            bitmapResolution: 1
        };

        const costumes = target.sprite.costumes;

        if (this.staticCostumeIndex < 0) {
            this.originalCostumeIndex = target.currentCostume;

            costumes.push(costume);

            this.staticCostumeIndex = costumes.length - 1;
        } else {
            if (this.staticCostumeIndex >= costumes.length) {
                console.error(
                    'Static Screen Generator: Static costume no longer exists.'
                );
                return false;
            }

            costumes[this.staticCostumeIndex] = costume;
        }

        target.setCostume(this.staticCostumeIndex);

        this.runtime.emit('TARGETS_UPDATE');

        return true;
    }

    // Starts the animation.
    startStatic() {
        const target = this.getTarget();

        if (!target) {
            return;
        }

        // Remove the previous generated costume if another sprite is selected.
        if (this.targetId && this.targetId !== target.id) {
            this.restoreCostume();
        }

        // Remember the sprite being animated.
        if (this.targetId !== target.id) {
            this.targetId = target.id;
            this.staticCostumeIndex = -1;
            this.originalCostumeIndex = target.currentCostume;
        }

        // Create the first frame.
        if (this.staticCostumeIndex < 0) {
            if (!this.createCostume(target)) {
                return;
            }
        }

        this.stopStatic();
        this.startTimer();
    }

    // Starts the repeating animation timer.
    startTimer() {
        if (!this.targetId) {
            return;
        }

        this.stopStatic();

        this.timer = setInterval(() => {
            const target = this.getAnimatedTarget();

            if (!target) {
                this.stopStatic();
                return;
            }

            this.createCostume(target);
        }, this.speed);
    }

    // Stops the animation but leaves the last static frame visible.
    stopStatic() {
        if (this.timer !== null) {
            clearInterval(this.timer);
            this.timer = null;
        }
    }

    // Removes the generated costume and restores the original costume.
    restoreCostume() {
        this.stopStatic();

        const target = this.getAnimatedTarget() || this.getTarget();

        if (!target || target.isStage) {
            return;
        }

        const costumes = target.sprite.costumes;

        // Restore the original costume before removing the generated one.
        if (
            this.originalCostumeIndex >= 0 &&
            this.originalCostumeIndex < costumes.length
        ) {
            target.setCostume(this.originalCostumeIndex);
        }

        // Remove only the costume generated by this extension.
        if (
            this.staticCostumeIndex >= 0 &&
            this.staticCostumeIndex < costumes.length
        ) {
            costumes.splice(this.staticCostumeIndex, 1);

            if (costumes.length > 0) {
                if (target.currentCostume >= costumes.length) {
                    target.setCostume(costumes.length - 1);
                }
            }

            this.runtime.emit('TARGETS_UPDATE');
        }

        this.staticCostumeIndex = -1;
        this.originalCostumeIndex = -1;
        this.targetId = null;

        this.staticCanvas = null;
        this.staticContext = null;
    }
}

const entry = {
    name: EXTENSION_NAME,
    extensionId: EXTENSION_ID,
    extensionURL: EXTENSION_URL,

    collaborator: 'i-do-code-alot',

    iconURL: '',
    insetIconURL: '',

    description: 'Generate adjustable black-and-white TV static on one sprite.',

    tags: [
        'graphics',
        'costume'
    ],

    featured: false,
    disabled: false,
    bluetoothRequired: false,
    internetConnectionRequired: false,
    helpLink: '',
    setFormatMessage: (formatMessage) => {},
    translationMap: {}
};

export {
    ExtensionBlocks as blockClass,
    entry
};
