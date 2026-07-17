import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BarberParticles } from '../effects/BarberParticles.js';

export class BarberShop {
    constructor(scene, renderer, camera, basePath = '', isMobile = false) {
        this.scene = scene;
        this.renderer = renderer;
        this.camera = camera;
        this.basePath = basePath;
        this.isMobile = isMobile;
        this.model = null;
        this.collisionMeshes = [];
        this.interactivePoints = [];
        this.widgetData = [];
        this.particles = null;
        this.barberPole = null;
        this.groundHeight = 0;
        this.loadingProgress = 0;
    }

    async load() {
        const loader = new GLTFLoader();
        const exrLoader = new EXRLoader();

        try {
            let modelLoaded = false;
            
            try {
                const gltf = await this.loadModel(`${this.basePath}/assets/models/barbershop.glb`, loader);
                if (gltf) {
                    this.model = gltf;
                    this.scene.add(this.model);
                    modelLoaded = true;
                    console.log('✅ Barbershop model loaded');
                    this.collisionMeshes = this.collectMeshesNamed(this.model, 'collide_');
                    if (this.collisionMeshes.length === 0) {
                        this.model.traverse((child) => {
                            if (child.isMesh) this.collisionMeshes.push(child);
                        });
                    }
                    console.log(`✅ ${this.collisionMeshes.length} collision meshes found`);
                    this.groundHeight = this.findGroundHeight(this.model);
                }
            } catch (e) {
                console.log('ℹ️ No barbershop model found, using procedural room');
            }

            if (!modelLoaded) {
                this.buildProceduralRoom();
                this.groundHeight = 0;
            }

            try {
                const envTexture = await this.loadEnvironment(`${this.basePath}/assets/env/barbershop.exr`, exrLoader);
                if (envTexture) {
                    this.scene.environment = envTexture;
                    this.scene.background = envTexture;
                    console.log('✅ Environment map loaded');
                }
            } catch (e) {
                console.log('ℹ️ No EXR found, using RoomEnvironment');
                const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
                const roomEnv = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
                this.scene.environment = roomEnv.texture;
                pmremGenerator.dispose();
            }

            // ── SAFE PARTICLES INIT ──
            try {
                this.particles = new BarberParticles(this.scene);
                console.log('✅ Particles initialized');
            } catch (e) {
                console.warn('⚠️ Particles failed, continuing without:', e);
                this.particles = null;
            }

            this.createInteractivePoints();
            this.createBarberPole();

            return this;

        } catch (error) {
            console.error('❌ Failed to load barbershop:', error);
            this.buildProceduralRoom();
            return this;
        }
    }

    loadModel(path, loader) {
        return new Promise((resolve, reject) => {
            loader.load(path, (gltf) => resolve(gltf.scene), (progress) => {
                this.loadingProgress = progress.loaded / progress.total;
            }, reject);
        });
    }

    loadEnvironment(path, loader) {
        return new Promise((resolve, reject) => {
            loader.load(path, (texture) => {
                texture.mapping = THREE.EquirectangularReflectionMapping;
                resolve(texture);
            }, undefined, reject);
        });
    }

    collectMeshesNamed(root, prefix) {
        const meshes = [];
        root.traverse((child) => {
            if (child.isMesh && child.name.startsWith(prefix)) meshes.push(child);
        });
        return meshes;
    }

    findGroundHeight(model) {
        let minY = Infinity;
        model.traverse((child) => {
            if (child.isMesh) {
                const box = new THREE.Box3().setFromObject(child);
                if (box.min.y < minY) minY = box.min.y;
            }
        });
        return minY === Infinity ? 0 : minY;
    }

    getGroundHeight() { return this.groundHeight; }
    getCollisionMeshes() { return this.collisionMeshes; }

    buildProceduralRoom() {
        console.log('🏗️ Building procedural barbershop...');

        const floorMat = new THREE.MeshStandardMaterial({
            color: 0x1a1410,
            roughness: 0.7,
            metalness: 0.1,
        });
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        floor.userData.isGround = true;
        this.scene.add(floor);

        const wallMat = new THREE.MeshStandardMaterial({ color: 0x2a2522, roughness: 0.9 });
        const backWall = new THREE.Mesh(new THREE.BoxGeometry(10, 3.2, 0.15), wallMat);
        backWall.position.set(0, 1.6, -5);
        backWall.receiveShadow = true;
        this.scene.add(backWall);
        this.collisionMeshes.push(backWall);

        const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.2, 10), wallMat);
        leftWall.position.set(-5, 1.6, 0);
        leftWall.receiveShadow = true;
        this.scene.add(leftWall);
        this.collisionMeshes.push(leftWall);

        const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.2, 10), wallMat);
        rightWall.position.set(5, 1.6, 0);
        rightWall.receiveShadow = true;
        this.scene.add(rightWall);
        this.collisionMeshes.push(rightWall);

        const mirrorMat = new THREE.MeshStandardMaterial({
            color: 0x0a0a0c,
            metalness: 1,
            roughness: 0.02,
            envMapIntensity: 1.5
        });
        const mirror = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.2), mirrorMat);
        mirror.position.set(0, 1.7, -4.92);
        this.scene.add(mirror);

        this.buildChair(-2.5, -3.8, 0x8B0000);
        this.buildChair(0, -3.8, 0x1a1a2e);
        this.buildChair(2.5, -3.8, 0x8B0000);
        this.buildPerson(0, 0.3, -3.5);
        this.buildShelf();

        const benchMat = new THREE.MeshStandardMaterial({
            color: 0x2a1f1a,
            roughness: 0.6,
            metalness: 0.2
        });
        const bench = new THREE.Mesh(new THREE.BoxGeometry(2, 0.4, 0.6), benchMat);
        bench.position.set(-3.5, 0.2, 3);
        bench.castShadow = true;
        bench.receiveShadow = true;
        this.scene.add(bench);
        this.collisionMeshes.push(bench);

        this.buildCeilingLights();
        console.log('✅ Procedural barbershop built');
    }

    buildChair(x, z, color) {
        const group = new THREE.Group();
        const baseMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.9, roughness: 0.3 });
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.08, 24), baseMat);
        base.position.y = 0.04;
        group.add(base);

        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.5, 16), baseMat);
        pole.position.y = 0.33;
        group.add(pole);

        const seatMat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.5, metalness: 0.1 });
        const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.38, 0.12, 24), seatMat);
        seat.position.y = 0.7;
        seat.castShadow = true;
        group.add(seat);

        const backMat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.5 });
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.08), backMat);
        back.position.set(0, 1.05, -0.25);
        back.castShadow = true;
        group.add(back);

        const armMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.2 });
        const armL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.4), armMat);
        armL.position.set(-0.4, 0.85, 0);
        group.add(armL);
        const armR = armL.clone();
        armR.position.x = 0.4;
        group.add(armR);

        group.position.set(x, 0, z);
        this.scene.add(group);
        return group;
    }

    buildPerson(x, y, z) {
        const group = new THREE.Group();
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4a574, roughness: 0.7 });
        const capeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 0.6, 12), capeMat);
        body.position.y = 0.45;
        body.castShadow = true;
        group.add(body);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 20), skinMat);
        head.position.y = 0.95;
        head.castShadow = true;
        group.add(head);
        const hairMat = new THREE.MeshStandardMaterial({ color: 0x2a1a0a, roughness: 0.9 });
        const hair = new THREE.Mesh(new THREE.SphereGeometry(0.175, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat);
        hair.position.y = 1.0;
        group.add(hair);
        const legMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.7 });
        for (let side of [-0.12, 0.12]) {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.4, 8), legMat);
            leg.position.set(side, 0.2, 0.2);
            group.add(leg);
        }
        group.position.set(x, y, z);
        this.scene.add(group);
        return group;
    }

    buildShelf() {
        const shelfMat = new THREE.MeshStandardMaterial({
            color: 0x1a1410,
            roughness: 0.6,
            metalness: 0.2
        });
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 0.3), shelfMat);
        shelf.position.set(3.8, 1.3, -4.7);
        shelf.castShadow = true;
        this.scene.add(shelf);

        const products = [{ color: 0xd4a574, x: 3.3 }, { color: 0x8B0000, x: 3.6 }, { color: 0x0044ff, x: 3.9 }, { color: 0xffffff, x: 4.2 }, { color: 0x222222, x: 4.5 }];
        products.forEach(p => {
            const mat = new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.3, metalness: 0.2 });
            const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.2, 8), mat);
            bottle.position.set(p.x, 1.5, -4.7);
            bottle.castShadow = true;
            this.scene.add(bottle);
        });
    }

    buildCeilingLights() {
        const lightMat = new THREE.MeshStandardMaterial({
            color: 0xffeedd,
            emissive: 0xffddbb,
            emissiveIntensity: 0.3,
            transparent: true,
            opacity: 0.9
        });
        for (let x of [-2, 0, 2]) {
            const light = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1), lightMat);
            light.position.set(x, 3.4, -2);
            light.rotation.x = -Math.PI / 2;
            const glowMat = new THREE.MeshStandardMaterial({
                color: 0xff8844,
                emissive: 0xff8844,
                emissiveIntensity: 0.1,
                transparent: true,
                opacity: 0.2
            });
            const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.8), glowMat);
            glow.position.set(x, 3.35, -2);
            glow.rotation.x = -Math.PI / 2;
            this.scene.add(light);
            this.scene.add(glow);
        }
    }

    createBarberPole() {
        const group = new THREE.Group();
        const poleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.1 });
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1, 16), poleMat);
        pole.position.y = 0.5;
        group.add(pole);

        const colors = [0xff0000, 0xffffff, 0x0044ff];
        for (let i = 0; i < 12; i++) {
            const stripe = new THREE.Mesh(
                new THREE.CylinderGeometry(0.085, 0.085, 0.08, 16),
                new THREE.MeshStandardMaterial({
                    color: colors[i % 3],
                    emissive: colors[i % 3],
                    emissiveIntensity: 0.2
                })
            );
            stripe.position.y = 0.05 + i * 0.08;
            stripe.rotation.y = i * 0.3;
            group.add(stripe);
        }

        const capMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8, roughness: 0.2 });
        const topCap = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), capMat);
        topCap.position.y = 1.0;
        group.add(topCap);
        const bottomCap = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), capMat);
        bottomCap.position.y = 0;
        group.add(bottomCap);

        const glowMat = new THREE.MeshStandardMaterial({
            color: 0xff4444,
            emissive: 0xff2222,
            emissiveIntensity: 0.5,
            transparent: true,
            opacity: 0.8
        });
        const glow = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), glowMat);
        glow.position.y = 1.1;
        group.add(glow);

        group.position.set(4.2, 0, 0);
        group.userData.isPole = true;
        this.scene.add(group);
        this.barberPole = group;
    }

    createInteractivePoints() {
        const points = [
            { pos: [-2.5, 1.2, -3.8], title: '✂️ Premium Chair', desc: 'Ergonomic barber chair with full recline' },
            { pos: [0, 1.2, -3.8], title: '💈 Master Barber', desc: 'Sergio — 15 years experience' },
            { pos: [2.5, 1.2, -3.8], title: '✂️ Style Station', desc: 'Complete styling tools available' },
            { pos: [3.8, 1.8, -4.7], title: '🧴 Premium Products', desc: 'Organic oils and pomades' },
            { pos: [-3.5, 0.8, 3], title: '🪑 Waiting Area', desc: 'Comfortable seating with complimentary coffee' },
        ];

        points.forEach((data, index) => {
            const sphere = new THREE.Mesh(
                new THREE.SphereGeometry(0.15, 12, 12),
                new THREE.MeshStandardMaterial({
                    color: 0xffffff,
                    emissive: 0x00ff88,
                    emissiveIntensity: 0.3,
                    transparent: true,
                    opacity: 0.8
                })
            );
            sphere.position.set(data.pos[0], data.pos[1], data.pos[2]);
            sphere.userData.isWidget = true;
            sphere.userData.index = index;
            this.scene.add(sphere);
            this.interactivePoints.push(sphere);
            this.widgetData.push({
                title: data.title,
                description: data.desc,
                position: new THREE.Vector3(data.pos[0], data.pos[1], data.pos[2])
            });
        });
    }

    checkProximity(playerPosition) {
        let activeIndex = -1;
        let closestDist = Infinity;
        this.interactivePoints.forEach((point, index) => {
            const dist = playerPosition.distanceTo(point.position);
            const isNear = dist < 1.0;
            if (isNear && dist < closestDist) {
                closestDist = dist;
                activeIndex = index;
            }
            const intensity = isNear ? 0.8 : 0.2;
            point.material.emissiveIntensity += (intensity - point.material.emissiveIntensity) * 0.05;
            point.material.opacity += (isNear ? 1.0 : 0.4 - point.material.opacity) * 0.05;
        });
        return activeIndex >= 0 ? this.widgetData[activeIndex] : null;
    }

    update(time, delta) {
        if (this.barberPole) {
            this.barberPole.children.forEach((child, index) => {
                if (index > 0 && index < 13) {
                    child.position.y += delta * 0.3;
                    if (child.position.y > 1.0) child.position.y = 0.05;
                }
            });
            const glow = this.barberPole.children[this.barberPole.children.length - 1];
            if (glow && glow.material) {
                glow.material.emissiveIntensity = 0.3 + Math.sin(time * 2) * 0.2;
            }
        }

        if (this.particles) {
            this.particles.update(time, delta);
        }

        this.interactivePoints.forEach((point, i) => {
            const pulse = 1 + Math.sin(time * 1.5 + i * 1.2) * 0.1;
            point.scale.set(pulse, pulse, pulse);
        });
    }
}