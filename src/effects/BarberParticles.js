import * as THREE from 'three';

export class BarberParticles {
    constructor(scene) {
        this.scene = scene;
        this.systems = [];
        
        // ── 1. Flying Scissors (rotating) ──
        this.createScissors();
        
        // ── 2. Floating Hair Snippets ──
        this.createHairParticles();
        
        // ── 3. Barber Pole Sparkles ──
        this.createSparkles();
        
        // ── 4. Dust Motes (cinematic) ──
        this.createDustMotes();
    }

    createScissors() {
        const count = 6;
        const positions = new Float32Array(count * 3);
        
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2;
            const radius = 2.5 + Math.random() * 1.5;
            positions[i*3] = Math.cos(angle + Math.random() * 0.5) * radius;
            positions[i*3+1] = 1.5 + Math.random() * 1.5;
            positions[i*3+2] = Math.sin(angle + Math.random() * 0.5) * radius - 1;
        }
        
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        
        // Create scissor icon as sprite
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        
        // Draw scissors ✂️
        ctx.fillStyle = 'rgba(255,255,255,0)';
        ctx.fillRect(0, 0, 64, 64);
        ctx.font = '40px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = 'rgba(255,200,100,0.5)';
        ctx.shadowBlur = 10;
        ctx.fillText('✂️', 32, 34);
        
        const texture = new THREE.CanvasTexture(canvas);
        
        const mat = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            opacity: 0.7
        });
        
        const system = [];
        for (let i = 0; i < count; i++) {
            const sprite = new THREE.Sprite(mat.clone());
            sprite.position.set(
                positions[i*3],
                positions[i*3+1],
                positions[i*3+2]
            );
            sprite.scale.set(0.6, 0.6, 1);
            sprite.userData = {
                angle: (i / count) * Math.PI * 2,
                radius: 2.5 + Math.random() * 1.5,
                speed: 0.3 + Math.random() * 0.3,
                phase: Math.random() * Math.PI * 2,
                floatSpeed: 0.2 + Math.random() * 0.2
            };
            this.scene.add(sprite);
            system.push(sprite);
        }
        this.systems.push({ type: 'scissors', objects: system });
    }

    createHairParticles() {
        const count = 400;
        const positions = new Float32Array(count * 3);
        const sizes = new Float32Array(count);
        const colors = new Float32Array(count * 3);
        
        for (let i = 0; i < count; i++) {
            positions[i*3] = (Math.random() - 0.5) * 8;
            positions[i*3+1] = Math.random() * 3;
            positions[i*3+2] = (Math.random() - 0.5) * 8;
            sizes[i] = 0.005 + Math.random() * 0.02;
            
            // Hair colors: browns, blacks, blondes
            const hue = 0.05 + Math.random() * 0.08;
            const sat = 0.3 + Math.random() * 0.5;
            const light = 0.2 + Math.random() * 0.6;
            const color = new THREE.Color().setHSL(hue, sat, light);
            colors[i*3] = color.r;
            colors[i*3+1] = color.g;
            colors[i*3+2] = color.b;
        }
        
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        
        const mat = new THREE.PointsMaterial({
            size: 0.015,
            transparent: true,
            opacity: 0.7,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            vertexColors: true
        });
        
        const system = new THREE.Points(geo, mat);
        system.userData.type = 'hair';
        system.userData.velocities = [];
        
        for (let i = 0; i < count; i++) {
            system.userData.velocities.push({
                x: (Math.random() - 0.5) * 0.01,
                y: -0.005 - Math.random() * 0.015,
                z: (Math.random() - 0.5) * 0.01,
                phase: Math.random() * Math.PI * 2
            });
        }
        
        this.scene.add(system);
        this.systems.push({ type: 'hair', object: system });
    }

    createSparkles() {
        const count = 100;
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const radius = 1 + Math.random() * 3;
            positions[i*3] = Math.cos(angle) * radius;
            positions[i*3+1] = 0.5 + Math.random() * 2.5;
            positions[i*3+2] = Math.sin(angle) * radius - 1;
            
            const gold = new THREE.Color().setHSL(0.08 + Math.random() * 0.05, 0.9, 0.5 + Math.random() * 0.3);
            colors[i*3] = gold.r;
            colors[i*3+1] = gold.g;
            colors[i*3+2] = gold.b;
        }
        
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        
        const spriteMap = this.createGlowSprite();
        const mat = new THREE.PointsMaterial({
            size: 0.08,
            map: spriteMap,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            vertexColors: true
        });
        
        const system = new THREE.Points(geo, mat);
        system.userData.type = 'sparkle';
        system.userData.time = 0;
        this.scene.add(system);
        this.systems.push({ type: 'sparkle', object: system });
    }

    createGlowSprite() {
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        gradient.addColorStop(0, 'rgba(255,255,255,1)');
        gradient.addColorStop(0.2, 'rgba(255,200,100,0.8)');
        gradient.addColorStop(1, 'rgba(255,200,100,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 64, 64);
        return new THREE.CanvasTexture(canvas);
    }

    createDustMotes() {
        const count = 300;
        const positions = new Float32Array(count * 3);
        
        for (let i = 0; i < count; i++) {
            positions[i*3] = (Math.random() - 0.5) * 9;
            positions[i*3+1] = Math.random() * 3.2;
            positions[i*3+2] = (Math.random() - 0.5) * 9;
        }
        
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        
        const mat = new THREE.PointsMaterial({
            color: 0x887766,
            size: 0.005,
            transparent: true,
            opacity: 0.15,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        
        const system = new THREE.Points(geo, mat);
        system.userData.type = 'dust';
        this.scene.add(system);
        this.systems.push({ type: 'dust', object: system });
    }

    update(time, delta) {
        this.systems.forEach(sys => {
            switch(sys.type) {
                case 'scissors':
                    sys.objects.forEach((sprite, i) => {
                        const data = sprite.userData;
                        data.angle += delta * data.speed;
                        const radius = data.radius + Math.sin(time * data.floatSpeed + data.phase) * 0.3;
                        sprite.position.x = Math.cos(data.angle) * radius;
                        sprite.position.z = Math.sin(data.angle) * radius - 1;
                        sprite.position.y += Math.sin(time * data.floatSpeed * 1.5 + data.phase) * delta * 0.1;
                        sprite.material.rotation += delta * 0.5;
                        // Pulse opacity
                        sprite.material.opacity = 0.4 + Math.sin(time * 2 + i) * 0.2;
                    });
                    break;
                    
                case 'hair':
                    const pos = sys.object.geometry.attributes.position;
                    const arr = pos.array;
                    const velocities = sys.object.userData.velocities;
                    for (let i = 0; i < arr.length / 3; i++) {
                        arr[i*3] += Math.sin(time * 0.5 + velocities[i].phase) * 0.001;
                        arr[i*3+1] += velocities[i].y * delta * 0.5;
                        arr[i*3+2] += Math.cos(time * 0.7 + velocities[i].phase) * 0.001;
                        
                        if (arr[i*3+1] < 0.1) {
                            arr[i*3] = (Math.random() - 0.5) * 8;
                            arr[i*3+1] = 2.5 + Math.random() * 0.5;
                            arr[i*3+2] = (Math.random() - 0.5) * 8;
                        }
                    }
                    pos.needsUpdate = true;
                    break;
                    
                case 'sparkle':
                    sys.object.material.size = 0.05 + Math.sin(time * 2 + sys.object.userData.time) * 0.03;
                    sys.object.userData.time += delta;
                    sys.object.rotation.y += delta * 0.05;
                    break;
                    
                case 'dust':
                    const dPos = sys.object.geometry.attributes.position;
                    const dArr = dPos.array;
                    for (let i = 0; i < dArr.length / 3; i++) {
                        dArr[i*3] += Math.sin(time * 0.1 + i) * 0.0005;
                        dArr[i*3+1] += Math.sin(time * 0.15 + i * 1.3) * 0.0005;
                        dArr[i*3+2] += Math.cos(time * 0.12 + i * 0.7) * 0.0005;
                    }
                    dPos.needsUpdate = true;
                    break;
            }
        });
    }
}