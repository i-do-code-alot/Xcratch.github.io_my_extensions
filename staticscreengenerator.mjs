const EXTENSION_ID = 'xcxStaticScreenGenerator';
const EXTENSION_NAME = 'Static Screen Generator';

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
        this.staticCostumeIndex = -1;
        this.originalCostumeIndex = -1;
        this.targetId = null;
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

    getTarget() {
        const target = this.runtime.getEditingTarget();

        if (!target || target.isStage) {
            return null;
        }

        return target;
    }

    setWidth(args) {
        this.width = this.clamp(Math.round(Number(args.WIDTH)), 1, 480);
    }

    setHeight(args) {
        this.height = this.clamp(Math.round(Number(args.HEIGHT)), 1, 360);
    }

    setSpeed(args) {
        this.speed = this.clamp(Number(args.SPEED), 1, 10000);

        if (this.timer !== null) {
            this.stopStatic();
            this.startStatic();
        }
    }

    setDensity(args) {
        this.density = this.clamp(Number(args.DENSITY), 0, 100);
    }

    setPixelSize(args) {
        this.pixelSize = this.clamp(Math.round(Number(args.SIZE)), 1, 100);
    }

    setFullscreen() {
        this.width = DEFAULT_WIDTH;
        this.height = DEFAULT_HEIGHT;
    }

    clamp(value, minimum, maximum) {
        if (!Number.isFinite(value)) {
            return minimum;
        }

        return Math.max(minimum, Math.min(maximum, value));
    }

    createCanvas() {
        this.staticCanvas = document.createElement('canvas');
        this.staticCanvas.width = this.width;
        this.staticCanvas.height = this.height;

        this.staticContext = this.staticCanvas.getContext('2d', {
            willReadFrequently: true
        });
    }

    drawStatic() {
        if (!this.staticCanvas || !this.staticContext) {
            this.createCanvas();
        }

        const context = this.staticContext;
        const width = this.width;
        const height = this.height;
        const size = this.pixelSize;

        context.fillStyle = '#000000';
        context.fillRect(0, 0, width, height);

        for (let y = 0; y < height; y += size) {
            for (let x = 0; x < width; x += size) {
                const white = Math.random() * 100 < this.density;

                context.fillStyle = white ? '#FFFFFF' : '#000000';
                context.fillRect(
                    x,
                    y,
                    Math.min(size, width - x),
                    Math.min(size, height - y)
                );
            }
        }
    }

    dataURLToBytes(dataURL) {
        const base64 = dataURL.split(',')[1];
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);

        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }

        return bytes;
    }

    createCostume() {
        const target = this.getTarget();

        if (!target) {
            return false;
        }

        const storage = this.runtime.storage;

        if (!storage || typeof storage.createAsset !== 'function') {
            console.error('Static Screen Generator: Scratch storage API unavailable.');
            return false;
        }

        this.drawStatic();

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
            costumes[this.staticCostumeIndex] = costume;
        }

        target.setCostume(this.staticCostumeIndex);
        this.runtime.emit('TARGETS_UPDATE');

        return true;
    }

    startStatic() {
        const target = this.getTarget();

        if (!target) {
            return;
        }

        if (this.targetId !== target.id) {
            this.stopStatic();

            this.targetId = target.id;
            this.staticCostumeIndex = -1;
            this.originalCostumeIndex = target.currentCostume;
        }

        if (this.staticCostumeIndex < 0) {
            this.createCostume();
        }

        if (this.timer !== null) {
            clearInterval(this.timer);
        }

        this.timer = setInterval(() => {
            const currentTarget = this.runtime.getTargetById(this.targetId);

            if (!currentTarget || currentTarget.isStage) {
                this.stopStatic();
                return;
            }

            this.createCostume();
        }, this.speed);
    }

    stopStatic() {
        if (this.timer !== null) {
            clearInterval(this.timer);
            this.timer = null;
        }
    }

    restoreCostume() {
        this.stopStatic();

        const target = this.targetId
            ? this.runtime.getTargetById(this.targetId)
            : this.getTarget();

        if (!target || target.isStage) {
            return;
        }

        if (
            this.originalCostumeIndex >= 0 &&
            this.originalCostumeIndex < target.sprite.costumes.length
        ) {
            target.setCostume(this.originalCostumeIndex);
        }

        if (this.staticCostumeIndex >= 0) {
            target.sprite.costumes.splice(this.staticCostumeIndex, 1);

            if (target.currentCostume >= target.sprite.costumes.length) {
                target.setCostume(
                    Math.max(0, target.sprite.costumes.length - 1)
                );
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
    extensionURL: 'https://example.com/staticscreengenerator.mjs',
    collaborator: 'OpenAI',
    iconURL: '',
    insetIconURL: '',
    description: 'Generate adjustable black-and-white TV static on one sprite.',
    tags: ['graphics', 'costume'],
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
