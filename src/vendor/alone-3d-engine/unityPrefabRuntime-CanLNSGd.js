import { n as e, r as t } from "./unityFile-C7zZkLRR.js";
import * as n from "three";
import { AttachedBindMode as r, DetachedBindMode as i, Object3D as a, Quaternion as o, SkinnedMesh as s } from "three";
//#region src/kernel/renderRecipe.ts
var c = /^\d+(?::[A-Za-z0-9_/-]+)?$/;
function l(e) {
	let t = String(e.roleId ?? "").trim();
	if (!c.test(t)) throw Error("roleId must be '<characterId>:<unit>' or '<characterId>'.");
	let n = e.motionRoleId == null ? null : String(e.motionRoleId).trim();
	if (n !== null && !c.test(n)) throw Error("motionRoleId must be null, '<characterId>:<unit>' or '<characterId>'.");
	let r = e.motionType ?? "costume";
	if (r !== "costume" && r !== "result" && r !== "preview") throw Error("motionType must be \"costume\", \"result\", \"preview\" or null.");
	let i = (t) => {
		let n = e[t];
		if (!Number.isInteger(n) || Number(n) <= 0) throw Error(`${t} must be a positive integer.`);
		return Number(n);
	}, a = e.headPackagePath, o = a == null ? null : String(a).trim();
	if (o !== null && (o.length === 0 || o.length > 1024 || o.includes("\0"))) throw Error("headPackagePath must be null or a non-empty string of at most 1024 characters without NUL bytes.");
	let s = e.headOptionalCostume3dId == null ? null : i("headOptionalCostume3dId"), l = e.hairFromCharacterId == null ? null : i("hairFromCharacterId"), u = l == null || e.hairFromCostume3dId == null ? null : i("hairFromCostume3dId"), d = e.headFromCharacterId == null ? null : i("headFromCharacterId"), f = e.bodyFromCharacterId == null ? null : i("bodyFromCharacterId"), p = f == null || e.bodyFromUnit == null ? null : String(e.bodyFromUnit).trim();
	if (p !== null && !/^[A-Za-z0-9_/-]+$/.test(p)) throw Error("bodyFromUnit must be a unit name.");
	return {
		roleId: t,
		hairFromCharacterId: l,
		hairFromCostume3dId: u,
		headFromCharacterId: d,
		bodyFromCharacterId: f,
		bodyFromUnit: p,
		bodyFromCostume3dId: f == null || e.bodyFromCostume3dId == null ? null : i("bodyFromCostume3dId"),
		bodyCostume3dId: i("bodyCostume3dId"),
		headCostume3dId: i("headCostume3dId"),
		headPackagePath: o,
		hairCostume3dId: i("hairCostume3dId"),
		headOptionalCostume3dId: s,
		motionRoleId: n,
		motionType: r
	};
}
function u(e) {
	return e.kind === "head_optional";
}
function d(e) {
	let t = String(e.roleId ?? "").trim();
	if (!c.test(t)) throw Error("roleId must be '<characterId>:<unit>' or '<characterId>'.");
	let n = e.headOptionalCostume3dId;
	if (!Number.isInteger(n) || Number(n) <= 0) throw Error("headOptionalCostume3dId must be a positive integer.");
	return {
		kind: "head_optional",
		roleId: t,
		headOptionalCostume3dId: Number(n)
	};
}
//#endregion
//#region src/base/browserCharacterRuntime.ts
var f = 1 / 60, p = 5;
function m(e, t) {
	let n = 0, r = !1, i = !1, a = Promise.resolve(), o = null, s = null, c = null, l = 0, u = 0, d = () => {
		if (i) throw Error("Haruki 3D runtime has been destroyed.");
	}, m = (n) => {
		d();
		let r = h(n);
		if (s?.key === r) return s.promise;
		let i = Promise.all([e.waitForPostProcessorReady?.() ?? Promise.resolve(), e.loadRenderRecipe({
			...n,
			content: t
		})]).then(() => void 0);
		return s = {
			key: r,
			promise: i
		}, a = i.then(() => void 0, () => void 0), i.catch(() => {
			s?.promise === i && (s = null);
		}), i;
	}, g = (t) => {
		if (!r || i) return;
		c === null && (c = t), l += Math.min(Math.max((t - c) / 1e3, 0), f * p), c = t;
		let a = 0;
		for (; l >= f && a < p;) u += f, e.stepRuntimeFrame(f, {
			advanceAnimation: !0,
			elapsedTime: u
		}), l -= f, a += 1;
		e.renderFrame(), n = requestAnimationFrame(g);
	};
	return {
		prepare: m,
		async load(t) {
			await m(t), !i && (e.stepRuntimeFrame(0, {
				advanceAnimation: !1,
				elapsedTime: u
			}), e.renderFrame());
		},
		play() {
			d(), !r && (r = !0, c = null, l = 0, n = requestAnimationFrame(g));
		},
		pause() {
			r && (r = !1, cancelAnimationFrame(n), n = 0, c = null, l = 0);
		},
		resize(t, n) {
			d(), e.setViewportSize(t, n), e.renderFrame();
		},
		setCharacterYawDegrees(t) {
			d(), e.setCharacterYawDegrees(t), r || e.renderFrame();
		},
		setViewYawDegrees(t) {
			d(), e.setViewYawDegrees(t), r || e.renderFrame();
		},
		setViewZoom(t) {
			d();
			let n = e.setViewZoom?.(t) ?? {
				zoom: t,
				heightOffset: 0
			};
			return r || e.renderFrame(), n;
		},
		setViewHeightOffset(t) {
			d();
			let n = e.setViewHeightOffset?.(t) ?? {
				zoom: 1,
				heightOffset: t
			};
			return r || e.renderFrame(), n;
		},
		async captureImage(t) {
			if (d(), !e.captureImage) throw Error("this engine cannot capture an image");
			return e.captureImage(t);
		},
		async setBackground(n) {
			d(), await e.setBackgroundMode?.(n, t), !r && !i && e.renderFrame();
		},
		destroy() {
			return o || (i = !0, s = null, r = !1, cancelAnimationFrame(n), n = 0, o = a.then(() => {
				e.destroy();
			}), o);
		}
	};
}
function h(e) {
	return u(e) ? [
		"head_optional",
		e.roleId,
		e.headOptionalCostume3dId
	].join("\0") : [
		"character",
		e.roleId,
		e.bodyCostume3dId,
		e.headCostume3dId,
		e.headPackagePath ?? "",
		e.hairCostume3dId,
		e.headOptionalCostume3dId ?? "",
		e.motionRoleId ?? "",
		e.motionType ?? "costume",
		e.hairFromCharacterId ?? "",
		e.hairFromCostume3dId ?? "",
		e.headFromCharacterId ?? "",
		e.bodyFromCharacterId ?? "",
		e.bodyFromUnit ?? "",
		e.bodyFromCostume3dId ?? ""
	].join("\0");
}
//#endregion
//#region src/parts/runtimePartComposer.ts
var g = /* @__PURE__ */ new WeakMap();
function _(e) {
	let t = e.toLowerCase();
	if (t === "head_optional" || t === "accessory") return "head_optional";
	if (t === "body" || t === "head" || t === "hair") return t;
	throw Error(`Unsupported runtime part type: ${e}`);
}
function v(e) {
	let t = _(e.partType);
	return (t === "head" || t === "head_optional") && b(e.headCostume3dAssetbundleType) ? "head" : t === "head" && x(e.headCostume3dAssetbundleType) ? "head_optional" : t;
}
function y(e) {
	try {
		return v(e);
	} catch {
		return null;
	}
}
function b(e) {
	return (e ?? "").trim().toLowerCase() === "head_and_hair";
}
function x(e) {
	let t = (e ?? "").trim().toLowerCase();
	return t === "head_only" || t === "head_all" || t === "head_front" || t === "head_back";
}
function S(e, t) {
	return `${e}:${ae(t)}`;
}
function C(e, t, n, r = {}) {
	return e.registry.filter((e) => e.characterId === t).filter((e) => r.unit === void 0 || I(e.unit, r.unit)).filter((e) => y(e) === n).filter(F).sort((e, t) => e.costume3dId - t.costume3dId);
}
function w(e) {
	let { partSet: t, selection: n, activeRoleId: r } = e, i = S(n.characterId, n.unit);
	if (r !== null && i !== r) throw Error(`Custom switching is limited to role ${r}. Reload/select another role before switching to ${i}.`);
	let a = T(t, n.characterId, n.unit, "body", n.bodyCostume3dId), o = O(t, n), s = E(t, D(t, n), "hair"), c = {
		...n,
		headPackagePath: o.packagePath
	}, l = k(t, c, o), u = l && v(l.part) === "head" ? l : s, d = l && v(l.part) === "head_optional" ? l : null, f = A(t, n);
	te(n.characterId, n.unit, [
		a,
		u,
		d,
		f
	].filter(Boolean)), ne(t.compatibility, c, v(o));
	let p = [
		a,
		u,
		d,
		f
	].filter(Boolean), m = L(o), h = R(p, m), g = t.role && S(t.role.characterId, t.role.unit) === i ? t.role : null;
	if (!g) throw Error(`The part set has no role ${i}.`);
	let _ = [a, ...R([
		u,
		d,
		f
	].filter(Boolean), m)].flatMap((e) => e.materialSlots ?? []);
	return {
		id: `custom-${[
			`content:${t.contentId}`,
			t.masterVersion ?? "unknown-master",
			i,
			`requested:${n.bodyCostume3dId}:${n.headCostume3dId}:${n.hairCostume3dId}:${n.headOptionalCostume3dId ?? "none"}`,
			`body:${a.packagePath ?? "unknown"}`,
			`head:${o.packagePath}`,
			`hair:${s.packagePath ?? "unknown"}`,
			`accessory:${f?.packagePath ?? d?.packagePath ?? "none"}`
		].map(encodeURIComponent).join("-")}`,
		displayName: `Custom ${i}`,
		characterId: n.characterId,
		characterHeightMeters: g.characterHeightMeters,
		skinColors: g.skinColors,
		materialSlots: _,
		runtimeExtension: se(h)
	};
}
function T(e, t, n, r, i) {
	let a = P(e, t, n, r, i);
	if (!a) throw Error(`Missing ${r} registry entry for role ${S(t, n)}, costume3dId ${i}.`);
	return E(e, a, r);
}
function E(e, t, n) {
	if (!e.packages.has(t.packagePath)) throw Error(`Missing loaded ${n} package for role ${S(t.characterId, t.unit)}, ${M(t)}.`);
	return N(e.packages.get(t.packagePath), t);
}
function D(e, t) {
	let n = P(e, t.characterId, t.unit, "hair", t.hairCostume3dId);
	if (!n) throw Error(`Missing hair registry entry for role ${S(t.characterId, t.unit)}, costume3dId ${t.hairCostume3dId}.`);
	let r = O(e, t).headCostume3dAssetbundleType?.trim().toLowerCase(), i = r ? n.headTypeVariants?.[r] : void 0;
	return i ? {
		...n,
		bundlePath: i.bundlePath,
		packagePath: i.packagePath
	} : n;
}
function O(e, t) {
	let n = t.headPackagePath?.trim() || null, r = e.registry.filter((e) => e.characterId === t.characterId && I(e.unit, t.unit) && e.costume3dId === t.headCostume3dId && ["head", "head_optional"].includes(y(e) ?? "") && F(e) && (n === null || e.packagePath === n)).sort((e, t) => {
		let n = e.packagePath.localeCompare(t.packagePath);
		return n === 0 ? v(e).localeCompare(v(t)) : n;
	});
	if (r.length === 0) {
		let e = n ? `, packagePath ${n}` : "";
		throw Error(`Missing head registry entry for role ${S(t.characterId, t.unit)}, costume3dId ${t.headCostume3dId}${e}.`);
	}
	if (new Set(r.map((e) => `${v(e)}|${e.packagePath}`)).size > 1) {
		let e = r.map((e) => `${v(e)}:${e.packagePath}`).join(", ");
		throw Error(`Ambiguous head registry entry for role ${S(t.characterId, t.unit)}, costume3dId ${t.headCostume3dId}; specify headPackagePath. Candidates: ${e}.`);
	}
	return r[0];
}
function k(e, t, n = O(e, t)) {
	if (ee(n)) return null;
	if (!e.packages.has(n.packagePath)) throw Error(`Missing loaded head package for role ${S(t.characterId, t.unit)}, ${M(n)}.`);
	return N(e.packages.get(n.packagePath), n);
}
function A(e, t) {
	let n = j(e, t);
	if (!n || ee(n)) return null;
	if (!e.packages.has(n.packagePath)) throw Error(`Missing loaded head_optional package for role ${S(t.characterId, t.unit)}, ${M(n)}.`);
	return N(e.packages.get(n.packagePath), n);
}
function j(e, t) {
	if (!t.headOptionalCostume3dId) return null;
	let n = e.registry.filter((e) => e.characterId === t.characterId && I(e.unit, t.unit) && e.costume3dId === t.headOptionalCostume3dId && y(e) === "head_optional" && F(e)).sort((e, t) => e.packagePath.localeCompare(t.packagePath));
	if (n.length === 0) throw Error(`Missing head_optional registry entry for role ${S(t.characterId, t.unit)}, costume3dId ${t.headOptionalCostume3dId}.`);
	let r = new Set(n.map((e) => e.packagePath));
	if (r.size > 1) throw Error(`Ambiguous head_optional registry entry for role ${S(t.characterId, t.unit)}, costume3dId ${t.headOptionalCostume3dId}; the legacy selector cannot identify one original source. Candidates: ${[...r].join(", ")}.`);
	return n[0];
}
function M(e) {
	let t = [
		`costume3dId ${e.costume3dId}`,
		`partType ${v(e)}`,
		`packagePath ${e.packagePath}`
	];
	e.bundlePath && t.push(`bundlePath ${e.bundlePath}`), e.colorVariationBundlePath && t.push(`colorVariationBundlePath ${e.colorVariationBundlePath}`);
	let n = e.warnings?.[0];
	return n && t.push(`warning ${n}`), t.join(", ");
}
function N(e, t) {
	let n = y(t) ?? e.part.partType;
	return {
		...e,
		packagePath: t.packagePath,
		part: {
			...e.part,
			costume3dId: t.costume3dId,
			partType: n,
			characterId: t.characterId,
			unit: t.unit,
			name: t.name ?? e.part.name,
			modelAssetbundleName: t.modelAssetbundleName ?? e.part.modelAssetbundleName,
			headCostume3dAssetbundleType: t.headCostume3dAssetbundleType ?? e.part.headCostume3dAssetbundleType
		}
	};
}
function P(e, t, n, r, i) {
	return e.registry.find((e) => e.characterId === t && I(e.unit, n) && e.costume3dId === i && y(e) === r && F(e));
}
function F(e) {
	return e.status !== "missing";
}
function ee(e) {
	return e.status === "empty" && y(e) === "head_optional";
}
function te(e, t, n) {
	let r = n.find((n) => n.part.characterId !== e || !I(n.part.unit, t));
	if (r) throw Error(`Part ${r.part.partType}/${r.part.costume3dId} belongs to role ${S(r.part.characterId, r.part.unit)}, not ${S(e, t)}.`);
}
function ne(e, t, n) {
	if (!e || n === "head") return;
	let r = ie(t.unit, t.headCostume3dId, t.hairCostume3dId);
	if (re(e).has(r)) throw Error(`Head ${t.headCostume3dId} and hair ${t.hairCostume3dId} are not available together.`);
}
function re(e) {
	if (!e) return /* @__PURE__ */ new Set();
	let t = g.get(e);
	if (t) return t;
	let n = new Set([...e.denied ?? [], ...(e.rules ?? []).filter((e) => e.state === "not_available")].map((e) => ie(e.unit, e.headCostume3dId, e.hairCostume3dId)));
	return g.set(e, n), n;
}
function ie(e, t, n) {
	return `${ae(e)}|${t}|${n}`;
}
function ae(e) {
	return e ?? "";
}
function I(e, t) {
	return ae(e) === ae(t);
}
function L(e) {
	return v(e) === "head_optional" ? {
		kind: "resolved_head_optional_source",
		activePartTypes: /* @__PURE__ */ new Set([
			"body",
			"hair",
			"head_optional"
		])
	} : {
		kind: "resolved_complete_head_source",
		activePartTypes: /* @__PURE__ */ new Set([
			"body",
			"head",
			"head_optional"
		])
	};
}
function R(e, t) {
	return e.filter((e) => oe(e, t));
}
function oe(e, t) {
	return t.activePartTypes.has(v(e.part));
}
function z(e) {
	return typeof e == "string" ? e : "";
}
function se(e) {
	let t = le(e);
	return {
		characterControllers: ce(e),
		nativeMeshes: tt(e, t),
		pjskSpringBone: {
			raw: t.raw,
			runtimeUnitySetup: t
		}
	};
}
function ce(e) {
	let t = e.findIndex((e) => {
		let t = v(e.part);
		return t === "head" || t === "hair";
	}), n = t >= 0 ? e[t].characterControllers ?? {} : {}, r = (e) => {
		if (Array.isArray(e)) return e.map(r);
		if (!ut(e) || ArrayBuffer.isView(e)) return e;
		let n = {};
		for (let [i, a] of Object.entries(e)) n[i] = (i === "pathId" || i === "transformPathId") && typeof a == "number" ? B(a, t) : i === "raw" ? a : r(a);
		return n;
	};
	return r(n);
}
function le(e) {
	let t = e.map((e, t) => we(e, t)), n = t[0]?.setup ?? {}, r = t.map((e) => e.prefabGraph).filter((e) => e !== null), i = e.flatMap((e) => [...e.warnings ?? [], ...e.springBone?.warnings ?? []]), a = ht(t.flatMap((e) => e.activeRoots)), o = t.flatMap((e) => e.managers), s = t.flatMap((e) => e.bones), c = t.flatMap((e) => e.extraBones), l = t.flatMap((e) => e.colliders), u = t.flatMap((e) => e.constraints), d = Ve(t), f = ue(i, d), p = Ke(t, d), m = Ge(s, d), h = ye(r);
	if (!h) throw Error("Composed parts do not provide the official model_combine_setup body/head paths.");
	let g = {
		...n,
		version: "0414",
		prefabGraphs: r,
		bodyHeadAssembly: h,
		rootSelectionProfile: {
			policy: "viewer_composed_active_parts",
			rootCandidates: []
		},
		setupPlan: {
			discoveryMode: "viewer_composed_part_runtime_package",
			rootPolicy: "active_custom_parts; manager ownership is rebuilt from composed hierarchy",
			orderedSteps: [
				"load active part packages",
				"merge part native meshes",
				"merge active part springbone records",
				"rebuild SpringManager ownership from composed hierarchy",
				"repair constraints after composition",
				"rebind colliderFlag springs to current body colliders",
				"reset spring runtime"
			],
			directBindingCount: d.filter((e) => e.sourceKind === "direct").length,
			colliderFlagBindingCount: d.filter((e) => e.sourceKind === "colliderFlag").length
		},
		activeRootProfile: {
			defaultBodyRoot: a[0] ?? "body",
			activeRoots: a.length ? a : ["body", "face"],
			inactiveRoots: []
		},
		funit: _e(e),
		raw: ve(t),
		managers: o,
		bones: s,
		extraBones: c,
		colliders: l,
		colliderBindings: d,
		bindingDecisions: m,
		constraintSetup: {
			version: "0414",
			sourceKind: "viewer_composed_part_runtime_package",
			constraints: u,
			warnings: ht(t.flatMap((e) => ft(e.setup.constraintSetup?.warnings)))
		},
		managerColliderCaches: p,
		warnings: f
	};
	return de(t, g, rt(e)), g;
}
function ue(e, t) {
	let n = t.filter((e) => e.sourceKind === "colliderFlag");
	return n.length > 0 && n.every((e) => mt(e.colliders).length > 0) ? e.filter((e) => !/has colliderFlag .* but no body colliders matched runtime CL_\* prefixes/.test(e)) : e;
}
function de(e, t, n) {
	for (let r of e.filter((e) => e.partType === "head_optional")) {
		let i = r.prefabGraph, a = lt(z(r.runtime.mount?.attachNode)), o = a ? fe(e, a) : null, s = (i?.transforms ?? []).find((e) => e.parentPathId == null && z(e.transformPath) === "optional");
		if (!i || !o || !s || typeof o.pathId != "number" || typeof s.pathId != "number") {
			t.warnings?.push(`Head optional prefab '${z(r.runtime.part.modelAssetbundleName) || "<unknown>"}' was not instantiated: official prefab root 'optional' or active attach node '${a || "<missing>"}' was not found.`);
			continue;
		}
		let c = (i.monoBehaviours ?? []).find((e) => z(e.scriptName) === "CharacterAccessoryTransformController" && me(z(e.transformPath), "optional"));
		if (c) {
			let e = z(c.transformPath), a = (i.transforms ?? []).find((t) => z(t.transformPath) === e);
			a ? (he(a, at(r.runtime, n)), i.headOptionalControllerPath = e) : t.warnings?.push(`Head optional controller target '${e || "<missing>"}' was not found in prefab 'optional'.`);
		} else s.localPosition = {
			X: 0,
			Y: 0,
			Z: 0
		}, s.localRotation = {
			x: 0,
			y: 0,
			z: 0,
			w: 1
		};
		pe(i, "optional"), s.parentPathId = o.pathId, o.childPathIds = [.../* @__PURE__ */ new Set([...o.childPathIds ?? [], s.pathId])], i.headOptionalAttachPath = z(o.transformPath), i.headOptionalPrefabRootPath = "optional";
	}
}
function fe(e, t) {
	for (let n of e) {
		if (n.partType === "head_optional" || !n.prefabGraph) continue;
		let e = n.prefabGraph.transforms ?? [], r = new Map(e.filter((e) => typeof e.pathId == "number").map((e) => [e.pathId, e])), i = new Map(pt(n.prefabGraph.gameObjects).map((e) => [ct(e.pathId, NaN), e.activeSelf !== !1 && e.activeInHierarchy !== !1])), a = (e) => typeof e.gameObjectPathId != "number" || i.get(e.gameObjectPathId) !== !1, o = (e) => {
			if (!a(e)) return null;
			if (z(e.name) === t || lt(z(e.transformPath)) === t) return e;
			for (let t of e.childPathIds ?? []) {
				let e = r.get(t), n = e ? o(e) : null;
				if (n) return n;
			}
			return null;
		};
		for (let t of n.activeRoots) {
			let n = e.find((e) => e.parentPathId == null && z(e.transformPath) === t), r = n ? o(n) : null;
			if (r) return r;
		}
	}
	return null;
}
function pe(e, t) {
	let n = (e) => me(z(e.transformPath), t);
	e.transforms = (e.transforms ?? []).filter(n), e.gameObjects = pt(e.gameObjects).filter(n), e.renderers = pt(e.renderers).filter(n), e.animators = pt(e.animators).filter(n), e.monoBehaviours = (e.monoBehaviours ?? []).filter(n), e.constraints = pt(e.constraints).filter(n), e.rootTransformPathIds = e.transforms.filter((e) => z(e.transformPath) === t).map((e) => e.pathId).filter((e) => typeof e == "number");
}
function me(e, t) {
	return e === t || e.startsWith(`${t}/`);
}
function he(e, t) {
	let n = st(t?.position, 0, 0, 0), r = st(t?.rotationEulerDegrees, 0, 0, 0), i = st(t?.scale, 1, 1, 1);
	e.localPosition = {
		X: n.x,
		Y: n.y,
		Z: n.z
	}, e.localRotation = ge(r), e.localScale = {
		X: Math.abs(i.x),
		Y: Math.abs(i.y),
		Z: Math.abs(i.z)
	};
}
function ge(e) {
	let t = e.x * Math.PI / 180, n = e.y * Math.PI / 180, r = e.z * Math.PI / 180, i = Math.cos(t / 2), a = Math.cos(n / 2), o = Math.cos(r / 2), s = Math.sin(t / 2), c = Math.sin(n / 2), l = Math.sin(r / 2);
	return {
		x: s * a * o - i * c * l,
		y: i * c * o + s * a * l,
		z: i * a * l + s * c * o,
		w: i * a * o - s * c * l
	};
}
function _e(e) {
	let t = e.map((e) => dt(e.springBone?.funit)).filter((e) => Object.keys(e).length > 0), n = (e, t) => typeof e[t] == "number" && Number.isFinite(e[t]) ? Math.max(Math.trunc(e[t]), 0) : 0, r = ht(t.flatMap((e) => ft(e.detectedScripts))).sort((e, t) => e.localeCompare(t));
	return {
		present: t.some((e) => e.present === !0),
		scriptCount: t.reduce((e, t) => e + n(t, "scriptCount"), 0),
		springManagerCount: t.reduce((e, t) => e + n(t, "springManagerCount"), 0),
		springBoneCount: t.reduce((e, t) => e + n(t, "springBoneCount"), 0),
		sphereColliderCount: t.reduce((e, t) => e + n(t, "sphereColliderCount"), 0),
		capsuleColliderCount: t.reduce((e, t) => e + n(t, "capsuleColliderCount"), 0),
		panelColliderCount: t.reduce((e, t) => e + n(t, "panelColliderCount"), 0),
		detectedScripts: r,
		policy: "metadata_only; do not merge with UTJ/Sekai SpringBone runtime"
	};
}
function ve(e) {
	let t = e.filter((e) => e.partType === "body").flatMap((e) => e.extraBones), n = e.filter((e) => e.partType === "head" || e.partType === "hair" || e.partType === "head_optional").flatMap((e) => e.extraBones);
	return {
		body: { extraBones: t },
		head: { extraBones: n }
	};
}
function ye(e) {
	let t = be(e), n = xe(e);
	return !t || !Se(e, "face") || !n ? null : {
		version: "0414",
		sourceKind: "viewer_composed_part_runtime_package",
		parentRootPath: "body",
		parentAttachPath: t,
		childRootPath: "face",
		childOriginPath: n,
		parentingMode: "model_combine_setup",
		coordinateSpace: "unity-left-handed",
		faceRendererName: "Face",
		combineNodeAName: "Neck",
		combineNodeBName: "Head",
		childMoveSuffix: "_target",
		parentCombineNodeAPath: t,
		parentCombineNodeBPath: `${t}/Head`,
		childCombineNodeAPath: n,
		childCombineNodeBPath: `${n}/Head`
	};
}
function be(e) {
	return ["body/Position/PositionOffset/Hip/Waist/Spine/Chest/Neck", "body/Position/Hip/Waist/Spine/Chest/Neck"].find((t) => Se(e, t)) ?? null;
}
function xe(e) {
	return ["face/Position/Hip/Waist/Spine/Chest/Neck", "face/Position"].find((t) => Se(e, t)) ?? null;
}
function Se(e, t) {
	return e.some((e) => pt(e?.transforms).some((e) => z(e.transformPath) === t));
}
function Ce(e) {
	let t = e.springBone ?? {};
	return {
		managers: t.managers,
		bones: t.bones,
		extraBones: t.extraBones,
		colliders: t.colliders,
		colliderBindings: t.colliderBindings,
		managerColliderCaches: t.managerColliderCaches,
		activeRootProfile: t.activeRootProfile,
		funit: t.funit,
		bindingDecisions: t.bindingDecisions,
		constraintSetup: t.constraintSetup
	};
}
function we(e, t) {
	let n = Ce(e), r = v(e.part), i = Te(r, ft(n.activeRootProfile?.activeRoots)), a = Ee(Fe(n.managers, t, r), i), o = Ee(Fe(n.bones, t, r), i), s = Ee(De(n.extraBones, t, r), i), c = Ee(Fe(n.colliders, t, r), i), l = ke(Fe(n.colliderBindings, t, r), o), u = Ae(Fe(n.managerColliderCaches, t, r), a), d = je(n.constraintSetup, t, r, i);
	return Ne(a, o, u), {
		runtime: e,
		partIndex: t,
		partType: r,
		setup: n,
		prefabGraph: Me(e.springBone?.prefabGraph, t),
		managers: a,
		bones: o,
		extraBones: s,
		colliders: c,
		colliderBindings: l,
		managerColliderCaches: u,
		constraints: d,
		activeRoots: i
	};
}
function Te(e, t) {
	return e === "body" && t.includes("body") ? ["body"] : (e === "head" || e === "hair") && t.includes("face") ? ["face"] : e === "head_optional" && t.includes("optional") ? ["optional"] : t.length ? [t[0]] : [e === "body" ? "body" : "face"];
}
function Ee(e, t) {
	let n = new Set(t.map((e) => $e(e)));
	return e.filter((e) => {
		let t = $e(et(e.nodePath) ?? e.poseRoot);
		return n.has(t);
	});
}
function De(e, t, n) {
	return Fe(e, t, n).map((e) => {
		let n = e, r = Oe(n.gameObject ?? n.GameObject, t), i = Oe(n.referenceBone ?? n.ReferenceBone, t);
		return n.gameObject = r, n.GameObject = r, n.referenceBone = i, n.ReferenceBone = i, n.nodePath = r?.transformPath ?? r?.TransformPath ?? null, n.poseRoot = et(n.nodePath) ?? null, n;
	});
}
function Oe(e, t) {
	if (!ut(e)) return e;
	let n = { ...e };
	return typeof n.pathId == "number" && (n.pathId = B(n.pathId, t)), typeof n.PathId == "number" && (n.PathId = B(n.PathId, t)), n;
}
function ke(e, t) {
	let n = new Set(t.map((e) => e.pathId).filter((e) => typeof e == "number"));
	return e.filter((e) => typeof e.sourceSpringBonePathId != "number" || n.has(e.sourceSpringBonePathId));
}
function Ae(e, t) {
	let n = new Set(t.map((e) => e.pathId).filter((e) => typeof e == "number"));
	return e.filter((e) => typeof e.managerPathId != "number" || n.has(e.managerPathId));
}
function je(e, t, n, r) {
	let i = new Set(r.map((e) => $e(e)));
	return Fe(e?.constraints, t, n).map((e) => {
		let n = pt(e.sources).map((e) => {
			let n = { ...e };
			return typeof n.sourcePathId == "number" && (n.sourcePathId = B(n.sourcePathId, t)), n;
		});
		return typeof e.worldUpObjectPathId == "number" && (e.worldUpObjectPathId = B(e.worldUpObjectPathId, t)), {
			...e,
			sources: n
		};
	}).filter((e) => {
		let t = $e(et(e.ownerPath));
		return !t || i.has(t);
	});
}
function Me(e, t) {
	if (!ut(e)) return null;
	let n = { ...e };
	return n.runtimePartIndex = t, n.transforms = pt(e.transforms).map((e) => {
		let n = {
			...e,
			runtimePartIndex: t
		};
		return typeof n.pathId == "number" && (n.pathId = B(n.pathId, t)), typeof n.PathId == "number" && (n.PathId = B(n.PathId, t)), typeof n.parentPathId == "number" && (n.parentPathId = B(n.parentPathId, t)), Array.isArray(n.childPathIds) && (n.childPathIds = n.childPathIds.map((e) => typeof e == "number" ? B(e, t) : e)), n;
	}), n.monoBehaviours = pt(e.monoBehaviours).map((e) => {
		let n = {
			...e,
			runtimePartIndex: t
		};
		return typeof n.pathId == "number" && (n.pathId = B(n.pathId, t)), n;
	}), n;
}
function Ne(e, t, n) {
	let r = /* @__PURE__ */ new Map();
	for (let n of e) {
		let e = n.nodePath, i = t.filter((t) => Pe(t.nodePath, e)).map((e) => e.pathId).filter((e) => typeof e == "number");
		i.length && (n.bonePathIds = i, typeof n.pathId == "number" && r.set(n.pathId, i));
	}
	for (let e of n) {
		let t = typeof e.managerPathId == "number" ? r.get(e.managerPathId) : void 0;
		t?.length && (e.springBonePathIds = t);
	}
}
function Pe(e, t) {
	return !e || !t ? !1 : e === t || e.startsWith(`${t}/`);
}
function Fe(e, t, n) {
	return Array.isArray(e) ? e.map((e) => {
		if (!ut(e)) return e;
		let r = { ...e };
		return r.runtimePartIndex = t, r.runtimePartType = n, typeof r.pathId == "number" && (r.pathId = B(r.pathId, t)), typeof r.index == "number" && (r.index = B(r.index, t)), typeof r.managerPathId == "number" && (r.managerPathId = B(r.managerPathId, t)), typeof r.pivotSourcePathId == "number" && (r.pivotSourcePathId = B(r.pivotSourcePathId, t)), typeof r.sourceSpringBonePathId == "number" && (r.sourceSpringBonePathId = B(r.sourceSpringBonePathId, t)), Array.isArray(r.bonePathIds) && (r.bonePathIds = r.bonePathIds.map((e) => typeof e == "number" ? B(e, t) : e)), Array.isArray(r.forceProviders) && (r.forceProviders = Ie(r.forceProviders, t)), Array.isArray(r.directColliderPathIds) && (r.directColliderPathIds = r.directColliderPathIds.map((e) => typeof e == "number" ? B(e, t) : e)), Array.isArray(r.sourceColliderPathIds) && (r.sourceColliderPathIds = r.sourceColliderPathIds.map((e) => typeof e == "number" ? B(e, t) : e)), Array.isArray(r.colliders) && (r.colliders = r.colliders.map((e) => typeof e == "number" ? B(e, t) : e)), Array.isArray(r.selectedColliderIndexes) && (r.selectedColliderIndexes = r.selectedColliderIndexes.map((e) => typeof e == "number" ? B(e, t) : e)), Array.isArray(r.sphereColliderIndexes) && (r.sphereColliderIndexes = r.sphereColliderIndexes.map((e) => typeof e == "number" ? B(e, t) : e)), Array.isArray(r.capsuleColliderIndexes) && (r.capsuleColliderIndexes = r.capsuleColliderIndexes.map((e) => typeof e == "number" ? B(e, t) : e)), Array.isArray(r.panelColliderIndexes) && (r.panelColliderIndexes = r.panelColliderIndexes.map((e) => typeof e == "number" ? B(e, t) : e)), Array.isArray(r.springBonePathIds) && (r.springBonePathIds = r.springBonePathIds.map((e) => typeof e == "number" ? B(e, t) : e)), ut(r.collidersByRoot) && (r.collidersByRoot = Le(r.collidersByRoot, t)), ut(r.candidateRoots) && (r.candidateRoots = Le(r.candidateRoots, t)), r;
	}) : [];
}
function Ie(e, t) {
	return e.map((e) => {
		if (!ut(e)) return e;
		let n = {
			...e,
			runtimePartIndex: t
		};
		return typeof n.sourcePathId == "number" && (n.sourcePathId = B(n.sourcePathId, t)), typeof n.springManagerPathId == "number" && (n.springManagerPathId = B(n.springManagerPathId, t)), n;
	});
}
function B(e, t) {
	return (t + 1) * 1e9 + e;
}
function Le(e, t) {
	return Object.fromEntries(Object.entries(e).map(([e, n]) => [e, Array.isArray(n) ? n.map((e) => typeof e == "number" ? B(e, t) : e).filter((e) => typeof e == "number") : []]));
}
var Re = [
	[1, "CL_Hip"],
	[2, "CL_Chest"],
	[4, "CL_Left_Arm"],
	[8, "CL_Right_Arm"],
	[16, "CL_Left_Elbow"],
	[32, "CL_Right_Elbow"]
];
function ze(e) {
	return Re.filter(([t]) => (e & t) !== 0).map(([, e]) => e);
}
function Be(e) {
	return e.flatMap((e) => e.partType === "body" ? [] : e.bones.filter((t) => (t.colliderFlag ?? 0) === 0 || typeof t.pathId != "number" ? !1 : !e.colliderBindings.some((e) => e.sourceSpringBonePathId === t.pathId && (e.sourceKind === "deferred_body_colliderFlag" || e.sourceKind === "colliderFlag"))).map((t) => ({
		sourceKind: "deferred_body_colliderFlag",
		partKind: t.partKind ?? e.partType,
		sourceSpringBonePathId: t.pathId,
		colliderFlag: t.colliderFlag,
		matchedPrefixes: ze(t.colliderFlag ?? 0),
		collidersByRoot: {},
		defaultRoot: "body",
		sourceColliderPathIds: [],
		colliders: [],
		rebindReason: "viewer_synthesized_missing_colliderFlag_binding"
	})));
}
function Ve(e) {
	let t = e.filter((e) => e.partType === "body").flatMap((e) => e.colliders), n = Ye(t);
	return Be(e).map((e) => He(e, t)).concat(e.flatMap((e) => e.colliderBindings.map((r) => {
		if (r.sourceKind === "deferred_body_colliderFlag" && e.partType !== "body") return He(r, t);
		if (r.sourceKind !== "colliderFlag" || e.partType === "body" || !Xe(n)) return r;
		let i = Ze(n);
		return {
			...r,
			collidersByRoot: n,
			defaultRoot: i.root,
			colliders: i.indexes,
			sourceColliderPathIds: i.indexes.map((e) => t.find((t) => t.index === e)?.pathId).filter((e) => typeof e == "number"),
			rebindReason: "viewer_composed_current_body_colliders"
		};
	})));
}
function He(e, t) {
	let n = Ue(e, t);
	return {
		...e,
		sourceKind: "colliderFlag",
		originalSourceKind: "deferred_body_colliderFlag",
		collidersByRoot: n.byRoot,
		defaultRoot: n.defaultRoot,
		colliders: n.indexes,
		sourceColliderPathIds: n.indexes.map((e) => t.find((t) => t.index === e)?.pathId).filter((e) => typeof e == "number"),
		rebindReason: "viewer_composed_deferred_body_colliderFlag"
	};
}
function Ue(e, t) {
	let n = ft(e.matchedPrefixes), r = Ye(t.filter((e) => typeof e.index == "number" && We(e, n))), i = Xe(r) ? Ze(r).root : $e(e.defaultRoot ?? "body");
	return {
		byRoot: r,
		defaultRoot: i,
		indexes: r[i] ?? []
	};
}
function We(e, t) {
	if (!t.length) return !1;
	let n = z(e.nodeName);
	return t.some((e) => n.startsWith(e));
}
function Ge(e, t) {
	let n = new Map(e.filter((e) => typeof e.pathId == "number").map((e) => [e.pathId, e]));
	return t.filter((e) => typeof e.sourceSpringBonePathId == "number").map((e) => {
		let t = n.get(e.sourceSpringBonePathId), r = Xe(e.collidersByRoot) ? e.collidersByRoot : { [e.defaultRoot ?? t?.poseRoot ?? "unknown"]: e.colliders ?? [] };
		return {
			sourceKind: e.sourceKind ?? "direct",
			partKind: e.partKind ?? t?.partKind ?? "Unknown",
			sourceSpringBonePathId: e.sourceSpringBonePathId,
			nodePath: t?.nodePath ?? null,
			poseRoot: t?.poseRoot ?? null,
			colliderFlag: typeof e.colliderFlag == "number" ? e.colliderFlag : null,
			directColliderPathIds: e.sourceKind === "direct" ? e.sourceColliderPathIds ?? [] : [],
			candidateRoots: r,
			defaultRoot: e.defaultRoot ?? null,
			selectedColliderIndexes: e.colliders ?? [],
			reason: e.sourceKind === "colliderFlag" ? "viewer custom composer rebound colliderFlag candidates to current body colliders" : "direct serialized collider references"
		};
	});
}
function Ke(e, t) {
	let n = new Map(e.flatMap((e) => e.colliders).filter((e) => typeof e.index == "number").map((e) => [e.index, e]));
	return e.flatMap((e) => e.managerColliderCaches.map((r) => e.partType === "head" || e.partType === "hair" ? qe(r, t, n) : Je(r, n)));
}
function qe(e, t, n) {
	let r = new Set(mt(e.springBonePathIds)), i = gt(t.filter((e) => typeof e.sourceSpringBonePathId == "number" && r.has(e.sourceSpringBonePathId) && e.sourceKind === "colliderFlag").flatMap((e) => mt(e.colliders)).filter((e) => n.has(e)));
	return i.length ? {
		...e,
		sphereColliderIndexes: i.filter((e) => z(n.get(e)?.scriptName).includes("Sphere")),
		capsuleColliderIndexes: i.filter((e) => z(n.get(e)?.scriptName).includes("Capsule")),
		panelColliderIndexes: i.filter((e) => z(n.get(e)?.scriptName).includes("Panel")),
		reason: "viewer_composed_head_body_collider_cache"
	} : Je(e, n);
}
function Je(e, t) {
	return {
		...e,
		sphereColliderIndexes: mt(e.sphereColliderIndexes).filter((e) => t.has(e)),
		capsuleColliderIndexes: mt(e.capsuleColliderIndexes).filter((e) => t.has(e)),
		panelColliderIndexes: mt(e.panelColliderIndexes).filter((e) => t.has(e)),
		reason: "viewer_composed_active_parts_manager_cache"
	};
}
function Ye(e) {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) {
		if (typeof n.index != "number") continue;
		let e = $e(et(n.nodePath) ?? n.poseRoot ?? "body"), r = t.get(e) ?? [];
		r.push(n.index), t.set(e, r);
	}
	return Object.fromEntries([...t.entries()].map(([e, t]) => [e, [...new Set(t)].sort((e, t) => e - t)]));
}
function Xe(e) {
	return !!(e && Object.values(e).some((e) => e.length > 0));
}
function Ze(e) {
	let [t, n] = Object.entries(e).sort(([e], [t]) => Qe(e) - Qe(t) || e.localeCompare(t))[0];
	return {
		root: t,
		indexes: n
	};
}
function Qe(e) {
	return e === "body" ? 0 : e === "sit_body" ? 1 : e === "guitar_body" ? 2 : 10;
}
function $e(e) {
	return (e ?? "").trim() || "body";
}
function et(e) {
	return e?.split("/").find(Boolean) ?? null;
}
function tt(e, t) {
	let n = [...t.warnings ?? []], r = [];
	for (let [i, a] of e.entries()) {
		let e = v(a.part);
		for (let o of pt(a.nativeMeshes?.meshes)) {
			let a = nt(o, i);
			if (e !== "head_optional") {
				r.push(a);
				continue;
			}
			let s = z(a.rendererTransformPath), c = pt(t.prefabGraphs).find((e) => ct(e.runtimePartIndex, -1) === i && !!z(e.headOptionalAttachPath)), l = z(c?.headOptionalPrefabRootPath);
			if (!c || !l) {
				n.push(`Head optional mesh '${z(o.meshPath) || z(o.meshName) || "<unnamed>"}' was skipped because the official prefab could not be mounted.`);
				continue;
			}
			s !== l && !s.startsWith(`${l}/`) || r.push({
				...a,
				sourceRendererTransformPath: s,
				rendererTransformPath: s
			});
		}
	}
	return {
		version: "0414",
		meshes: r,
		warnings: n
	};
}
function nt(e, t) {
	let n = { ...e };
	for (let e of [
		"rendererPathId",
		"rendererTransformPathId",
		"rootBonePathId"
	]) typeof n[e] == "number" && (n[e] = B(n[e], t));
	return Array.isArray(n.bonePathIds) && (n.bonePathIds = n.bonePathIds.map((e) => typeof e == "number" ? B(e, t) : e)), n;
}
function rt(e) {
	let t = [
		...e.filter((e) => v(e.part) === "head"),
		...e.filter((e) => v(e.part) === "hair"),
		...e.filter((e) => v(e.part) !== "head_optional")
	];
	for (let e of t) {
		let t = it(z(e.source?.bundlePath));
		if (t) return t;
		let n = it(z(e.part.modelAssetbundleName));
		if (n) return n;
	}
	return null;
}
function it(e) {
	let t = e.replace(/\\/g, "/").replace(/\.bundle$/i, "").match(/(?:^|\/)face\/([^/]+)\/([^/]+)$/i);
	return t ? `${t[1]}/${t[2]}` : null;
}
function at(e, t) {
	if (!t) return null;
	let n = ot(e)[t];
	return ut(n) ? n : null;
}
function ot(e) {
	return dt(e.mount?.accessoryTransformAdjustments);
}
function st(e, t, n, r) {
	let i = dt(e);
	return {
		x: ct(i.x ?? i.X, t),
		y: ct(i.y ?? i.Y, n),
		z: ct(i.z ?? i.Z, r)
	};
}
function ct(e, t) {
	return typeof e == "number" && Number.isFinite(e) ? e : t;
}
function lt(e) {
	return (e?.replace(/\\/g, "/").split("/").filter(Boolean).pop() ?? "") || null;
}
function ut(e) {
	return !!(e && typeof e == "object" && !Array.isArray(e));
}
function dt(e) {
	return ut(e) ? e : {};
}
function ft(e) {
	return Array.isArray(e) ? e.filter((e) => typeof e == "string") : [];
}
function pt(e) {
	return Array.isArray(e) ? e.filter((e) => ut(e)) : [];
}
function mt(e) {
	return Array.isArray(e) ? e.filter((e) => typeof e == "number") : [];
}
function ht(e) {
	return [...new Set(e)];
}
function gt(e) {
	return [...new Set(e)].sort((e, t) => e - t);
}
function _t(e) {
	let { runtime: t, role: n } = e;
	if (v(t.part) !== "head_optional") throw Error(`Part ${t.packagePath} is not a head_optional part.`);
	let r = "optional", i = Me(t.springBone?.prefabGraph, 0), a = i?.transforms?.find((e) => e.parentPathId == null && z(e.transformPath) === r);
	if (!i || !a) throw Error(`Head optional part ${t.packagePath} has no official prefab root '${r}'.`);
	pe(i, r), a.localPosition = {
		X: 0,
		Y: 0,
		Z: 0
	}, a.localRotation = {
		x: 0,
		y: 0,
		z: 0,
		w: 1
	}, i.headOptionalPrefabRootPath = r;
	let o = pt(t.nativeMeshes?.meshes).map((e) => nt(e, 0)).filter((e) => me(z(e.rendererTransformPath), r));
	if (o.length === 0) throw Error(`Head optional part ${t.packagePath} has no renderer under '${r}'.`);
	let s = [...t.warnings ?? []], c = {
		version: "0414",
		prefabGraphs: [i],
		managers: [],
		bones: [],
		extraBones: [],
		colliders: [],
		colliderBindings: [],
		managerColliderCaches: [],
		bindingDecisions: [],
		constraintSetup: {
			version: "0414",
			sourceKind: "viewer_head_optional_part_runtime_package",
			constraints: [],
			warnings: []
		},
		warnings: s
	}, l = S(t.part.characterId, t.part.unit);
	return {
		id: `head_optional-${encodeURIComponent(l)}-${encodeURIComponent(t.packagePath ?? String(t.part.costume3dId))}`,
		displayName: t.part.name ?? `Head optional ${t.part.costume3dId}`,
		characterId: t.part.characterId,
		characterHeightMeters: n.characterHeightMeters,
		skinColors: n.skinColors,
		materialSlots: t.materialSlots ?? [],
		runtimeExtension: {
			characterControllers: {},
			nativeMeshes: {
				version: "0414",
				meshes: o,
				warnings: s
			},
			pjskSpringBone: {
				raw: {},
				runtimeUnitySetup: c
			}
		}
	};
}
//#endregion
//#region src/parts/customWardrobeController.ts
var vt = class {
	options;
	partSet = null;
	selection = null;
	activeRoleId = null;
	combined = null;
	constructor(e) {
		this.options = e;
	}
	loadPartPackageSet(e) {
		this.partSet = e, this.selection = null, this.activeRoleId = null, this.combined = null;
	}
	getPartPackageSet() {
		return this.partSet;
	}
	getCustomSelection() {
		return this.selection ? { ...this.selection } : null;
	}
	getActiveRoleId() {
		return this.activeRoleId;
	}
	selectRole(e, t) {
		if (!this.partSet) throw Error("No custom part package set is loaded.");
		this.activeRoleId = S(e, t), this.selection && S(this.selection.characterId, this.selection.unit) !== this.activeRoleId && (this.selection = null, this.combined = null);
	}
	getCombinedCharacter() {
		return this.combined;
	}
	async setCustomSelection(e, t = () => !0) {
		if (!this.partSet) throw Error("No custom part package set is loaded.");
		let n = this.resolveHeadSource(e);
		if (this.assertSameActiveCharacter(n), await this.ensureSelectionPackages(n), !t()) throw yt();
		this.activeRoleId ??= S(n.characterId, n.unit);
		let r = this.compose(n);
		return this.selection = { ...n }, this.combined = r, r;
	}
	resolveHeadSource(e) {
		if (!this.partSet) throw Error("No custom part package set is loaded.");
		let t = O(this.partSet, e);
		return {
			...e,
			headPackagePath: t.packagePath
		};
	}
	assertSameActiveCharacter(e) {
		let t = S(e.characterId, e.unit);
		if (this.activeRoleId !== null && t !== this.activeRoleId) throw Error(`Custom switching is limited to active role ${this.activeRoleId}. Select/reload role ${t} before switching parts.`);
	}
	async ensureSelectionPackages(e) {
		if (!this.partSet || !this.options.loadPartRuntime) return;
		let t = O(this.partSet, e), n = [
			this.findRegistryEntry(e, "body", e.bodyCostume3dId),
			t,
			D(this.partSet, e),
			j(this.partSet, e)
		].filter((e) => e !== null && e.status !== "empty");
		await Promise.all(n.map(async (e) => {
			if (!this.partSet.packages.has(e.packagePath) && !await this.options.loadPartRuntime(e)) throw Error(`Failed to load ${e.partType} package ${e.packagePath}.`);
		}));
	}
	findRegistryEntry(e, t, n) {
		if (!this.partSet) throw Error("No custom part package set is loaded.");
		let r = C(this.partSet, e.characterId, t, { unit: e.unit }).find((e) => e.costume3dId === n);
		if (!r) throw Error(`No ${t} registry entry for role ${S(e.characterId, e.unit)}, costume3dId ${n}.`);
		return r;
	}
	compose(e) {
		if (!this.partSet) throw Error("No custom part package set is loaded.");
		return w({
			partSet: this.partSet,
			selection: e,
			activeRoleId: this.activeRoleId ?? S(e.characterId, e.unit)
		});
	}
};
function yt() {
	let e = /* @__PURE__ */ Error("Custom part selection was superseded by a newer request.");
	return e.name = "AbortError", e;
}
//#endregion
//#region src/original/unityBundle.ts
var bt = /* @__PURE__ */ function(e) {
	return e[e.GameObject = 1] = "GameObject", e[e.Transform = 4] = "Transform", e[e.Material = 21] = "Material", e[e.MeshRenderer = 23] = "MeshRenderer", e[e.Renderer = 25] = "Renderer", e[e.Texture2D = 28] = "Texture2D", e[e.MeshFilter = 33] = "MeshFilter", e[e.Mesh = 43] = "Mesh", e[e.Shader = 48] = "Shader", e[e.AnimationClip = 74] = "AnimationClip", e[e.Animator = 95] = "Animator", e[e.MonoBehaviour = 114] = "MonoBehaviour", e[e.MonoScript = 115] = "MonoScript", e[e.SkinnedMeshRenderer = 137] = "SkinnedMeshRenderer", e[e.AssetBundle = 142] = "AssetBundle", e[e.RectTransform = 224] = "RectTransform", e;
}({});
function xt(e, t) {
	if (!e) throw Error(t);
}
var St = class {
	name;
	serialized;
	streams = /* @__PURE__ */ new Map();
	pathCache = /* @__PURE__ */ new Map();
	assetBundle;
	cabName;
	size;
	constructor(n, r) {
		if (this.name = n, r instanceof Map) {
			this.cabName = n, this.size = 0, this.serialized = {
				objects: r,
				externals: [],
				unityVersion: "2022.3.62f2",
				targetPlatform: 13,
				objectTableOffset: 0
			}, this.assetBundle = {
				m_Name: n,
				m_Container: [],
				m_PreloadTable: [],
				m_Dependencies: []
			};
			return;
		}
		let i = t(r);
		this.size = [...i.nodes.values()].reduce((e, t) => e + t.bytes.length, 0);
		let a = null, o = "";
		for (let t of i.nodes.values()) t.flags & 4 ? (xt(!a, `${n}: more than one SerializedFile`), a = e(t.bytes), o = t.path) : this.streams.set(t.path, t.bytes);
		xt(a, `${n}: no SerializedFile`), this.serialized = a, this.cabName = o;
		let s = [...a.objects.values()].find((e) => e.classId === 142);
		xt(s, `${n}: no AssetBundle object`), this.assetBundle = s.read();
	}
	get objects() {
		return this.serialized.objects.values();
	}
	object(e) {
		return this.serialized.objects.get(e) ?? null;
	}
	local(e) {
		return !e || e.m_PathID === 0n || e.m_FileID !== 0 ? null : this.object(e.m_PathID);
	}
	read(e) {
		return this.local(e)?.read() ?? null;
	}
	externalCab(e) {
		let t = e > 0 ? this.serialized.externals[e - 1]?.path ?? null : null;
		return t ? t.split("/").pop() : null;
	}
	stream(e, t, n) {
		let r = e.split("/").pop(), i = this.streams.get(r);
		return xt(i, `${this.name}: stream ${e} not in bundle`), xt(t + n <= i.length, `${this.name}: stream range ${t}+${n} exceeds ${r}`), i.subarray(t, t + n);
	}
	resource(e, t) {
		let n = this.assetBundle.m_Container.filter((n) => {
			let r = this.local(n.second.asset);
			if (!r || r.classId !== 1 || r.read().m_Name.toLowerCase() !== e.toLowerCase()) return !1;
			let i = n.first.replace(/\\/g, "/"), a = /\/(fbx|sourceimages)\//i.test(i);
			return i.toLowerCase().endsWith(t.toLowerCase()) && !a;
		});
		xt(n.length === 1, `${this.name}: resource ${e} matches ${n.length} container entries ending in ${t}`);
		let r = n[0], i = this.local(r.second.asset), a = this.assetBundle.m_PreloadTable, o = Math.max(r.second.preloadIndex, 0), s = Math.min(o + Math.max(r.second.preloadSize, 0), a.length), c = [], l = /* @__PURE__ */ new Set();
		for (let e = o; e < s; e++) {
			let t = this.local(a[e]);
			t && !l.has(t.pathId) && (l.add(t.pathId), c.push(t));
		}
		return l.has(i.pathId) || c.push(i), {
			containerPath: r.first,
			root: i,
			objects: c
		};
	}
	transformPath(e) {
		let t = this.pathCache.get(e);
		if (t !== void 0) return t;
		let n = this.object(e)?.read(), r = n ? this.read(n.m_GameObject) : null, i;
		return i = !n || !r ? `transform:${e}` : this.local(n.m_Father) ? `${this.transformPath(n.m_Father.m_PathID)}/${r.m_Name}` : r.m_Name, this.pathCache.set(e, i), i;
	}
	gameObjectTransform(e) {
		for (let t of e.m_Component) {
			let e = this.local(t.component);
			if (e && (e.classId === 4 || e.classId === 224)) return e.pathId;
		}
		return null;
	}
	script(e) {
		let t = this.read(e.m_Script);
		return t ? {
			name: t.m_ClassName || t.m_Name,
			namespace: t.m_Namespace ?? ""
		} : {
			name: `missing-script:${e.m_Script.m_PathID}`,
			namespace: ""
		};
	}
};
//#endregion
//#region src/original/originalTextures.ts
function Ct(e, t) {
	if (!e) throw Error(t);
}
var wt = {
	48: 4,
	49: 5,
	50: 6,
	51: 8,
	52: 10,
	53: 12
}, Tt = {
	4: n.RGBA_ASTC_4x4_Format,
	5: n.RGBA_ASTC_5x5_Format,
	6: n.RGBA_ASTC_6x6_Format,
	8: n.RGBA_ASTC_8x8_Format,
	10: n.RGBA_ASTC_10x10_Format,
	12: n.RGBA_ASTC_12x12_Format
}, Et = 7, Dt = 1, Ot = /* @__PURE__ */ new Map([
	[34, [n.RGB_ETC2_Format, 8]],
	[45, [n.RGB_ETC2_Format, 8]],
	[47, [n.RGBA_ETC2_EAC_Format, 16]]
]), kt = null;
async function At(e) {
	return kt ||= (async () => {
		let t = e ?? await (await fetch("data:application/wasm;base64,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IBNBCGohEyAIQQhqIQggA0EIaiEDIA9BBGohDyABQQhqIQEgBUEBaiIFIA0oAgQgDSgCAGxIDQALDAELIA0oAgQgDSgCAGwhACANKAIQQQFMBEAgAEEATA0BQQAhDwNAIAEgAmogDSgCPCANKAJMIAIgDWpBvAFqIgAoAgAgDSgCJEECdEHgtghqKAIAEQAArSANKAJAIA0oAlAgACgCACANKAIkQQJ0QeC2CGooAgARAACtQhCGhCANKAJEIA0oAlQgACgCACANKAIkQQJ0QeC2CGooAgARAACtQiCGhCANKAJIIA0oAlggACgCACANKAIkQQJ0QaC3CGooAgARAACtQjCGhDcDACACQQhqIQIgD0EBaiIPIA0oAgQgDSgCAGxIDQALDAELIABBAEwNACANQTxqIQUgDUEkaiECQbwKIRMDQCABIANqIAUgDSATaigCACIAQQV0aiIHKAIAIAcoAhAgAyANakG8AWoiBigCACACIABBAnRqIgAoAgBBAnRB4LYIaigCABEAAK0gBygCBCAHKAIUIAYoAgAgACgCAEECdEHgtghqKAIAEQAArUIQhoQgBygCCCAHKAIYIAYoAgAgACgCAEECdEHgtghqKAIAEQAArUIghoQgBygCDCAHKAIcIAYoAgAgACgCAEECdEGgtwhqKAIAEQAArUIwhoQ3AwAgE0EEaiETIANBCGohAyAIQQFqIgggDSgCBCANKAIAbEgNAAsLIAlBEGokAAwBCyAdQQBMDQBBACEBICdFBEAgBCEAA0AgAEL//4OAcDcDACAAQThqQv//g4BwNwMAIABBMGpC//+DgHA3AwAgAEEoakL//4OAcDcDACAAQSBqQv//g4BwNwMAIABBGGpC//+DgHA3AwAgAEEQakL//4OAcDcDACAAQQhqQv//g4BwNwMAIABBQGshACAmIAFBCGoiAUcNAAsLIB5FDQAgBCABQQN0aiEAIB4hAQNAIABC//+DgHA3AwAgAEEIaiEAIAFBAWsiAQ0ACwsCQCAbQQBMIgANACAADQBBACEGIAQhAyAjIQIDQCAiIQAgAyEBIAIhCCAbIQUgBiAvaiArTg0BA0AgACAqSARAIAggASkDADcDACAAQQFqIQAgAUEIaiEBIAhBCGohCCAFQQFrIgUNAQsLIAMgJWohAyACIC1qIQIgBkEBaiIGIBtHDQALCyAbICJqISIgIyAlaiEjIA5BEGohDiAoQQFqIiggJEcNAAsgICAuaiEgICFBAWoiISAsRw0AC0HgwAgtAABBf3NBAXELIARBgBhqJAALC4o2WQBBhIAICwUBAAAAAgBBlIAICzUBAAAAAgAAAAEAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAAAAAgAAAAAAAAABAAAAAgBB1IAICyUBAAAAAgAAAAEAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAEGEgQgLBQEAAAACAEGUgQgLNQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAEHUgQgLNQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAAAABAAAAAAAAAAEAAAACAEGUgggLNQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAEHUgggLNQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAEGUgwgLNQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAEHUgwgLNQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAEGUhAgLNQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAEHUhAgLJQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAQYSFCAsFAQAAAAIAQZSFCAs1AQAAAAIAAAABAAAAAAAAAAEAAAACAAAAAgAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAQdSFCAs1AQAAAAIAAAABAAAAAAAAAAEAAAACAAAAAgAAAAAAAAABAAAAAgAAAAEAAAAAAAAAAQAAAAIAQZSGCAs1AQAAAAIAAAABAAAAAAAAAAEAAAACAAAAAgAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAQdSGCAs1AQAAAAIAAAABAAAAAAAAAAEAAAACAAAAAgAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAQZSHCAs1AQAAAAIAAAABAAAAAAAAAAEAAAACAAAAAgAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAQdSHCAspAQAAAAIAAAABAAAAAAAAAAEAAAACAAAAAgAAAAAAAAABAAAAAgAAAAIAQZCICAspAQAAAAEAAAABAAAAAAAAAAIAAAACAAAAAgAAAAAAAAACAAAAAgAAAAIAQcyICAshAQAAAAEAAAABAAAAAQAAAAEAAAACAAAAAgAAAAIAAAABAEGQiQgLKQEAAAABAAAAAQAAAAAAAAACAAAAAgAAAAIAAAAAAAAAAgAAAAIAAAACAEHMiQgLLQEAAAABAAAAAQAAAAEAAAABAAAAAgAAAAIAAAACAAAAAQAAAAEAAAABAAAAAQBBkIoICykBAAAAAQAAAAEAAAAAAAAAAgAAAAIAAAACAAAAAAAAAAIAAAACAAAAAgBBzIoICy0BAAAAAQAAAAEAAAABAAAAAQAAAAIAAAACAAAAAgAAAAEAAAACAAAAAgAAAAIAQZCLCAspAQAAAAEAAAABAAAAAAAAAAIAAAACAAAAAgAAAAAAAAACAAAAAgAAAAIAQcyLCAstAQAAAAEAAAABAAAAAQAAAAEAAAACAAAAAgAAAAIAAAABAAAAAgAAAAIAAAACAEGQjAgLKQEAAAABAAAAAQAAAAAAAAACAAAAAgAAAAIAAAAAAAAAAgAAAAIAAAACAEHMjAgLIQEAAAABAAAAAQAAAAEAAAABAAAAAgAAAAIAAAACAAAAAQBB/IwICwEBAEGQjQgLKQEAAAABAAAAAQAAAAAAAAACAAAAAgAAAAIAAAAAAAAAAgAAAAIAAAACAEHMjQgLMQEAAAABAAAAAQAAAAEAAAABAAAAAgAAAAIAAAACAAAAAQAAAAEAAAABAAAAAQAAAAEAQZCOCAspAQAAAAEAAAABAAAAAAAAAAIAAAACAAAAAgAAAAAAAAACAAAAAgAAAAIAQcyOCAsxAQAAAAEAAAABAAAAAQAAAAEAAAACAAAAAgAAAAIAAAABAAAAAgAAAAIAAAACAAAAAQBBkI8ICykBAAAAAQAAAAEAAAAAAAAAAgAAAAIAAAACAAAAAAAAAAIAAAACAAAAAgBBzI8ICzEBAAAAAQAAAAEAAAABAAAAAQAAAAIAAAACAAAAAgAAAAEAAAACAAAAAgAAAAIAAAABAEGMkAgLAQIAQZyQCAsBAgBBrJAIC0ECAAAAAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAAAAAQAAAAEAAAABAAAAAgBB/JAICwECAEGMkQgLAQIAQZyRCAsBAgBBrJEIC0ECAAAAAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAAAAAQAAAAEAAAABAAAAAgBB/JEICwECAEGMkggLAQIAQZySCAsBAgBBrJIIC0ECAAAAAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAAAAAQAAAAEAAAABAAAAAgBB/JIICwECAEGMkwgLAQIAQZyTCAsBAgBBrJMIC1ECAAAAAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAAAAAQAAAAEAAAABAAAAAgAAAAIAAAACAAAAAgAAAAIAQYyUCAsBAgBBnJQICwECAEGslAgLUQIAAAACAAAAAgAAAAIAAAACAAAAAQAAAAEAAAABAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAAAAAQAAAAEAAAABAAAAAgBBjJUICwECAEGclQgLAQIAQayVCAtRAgAAAAIAAAACAAAAAgAAAAIAAAABAAAAAQAAAAEAAAACAAAAAQAAAAEAAAABAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAEGMlggLAQIAQZyWCAsBAgBBrJYIC1ECAAAAAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAAAAAQAAAAEAAAABAAAAAgAAAAEAAAABAAAAAQAAAAIAQYyXCAsBAgBBnJcICwECAEGslwgLUQIAAAACAAAAAgAAAAIAAAACAAAAAQAAAAEAAAABAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAAAAAgAAAAIAAAACAAAAAgBB8JgIC40CAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAQfCbCAsNAgAAAAIAAAACAAAAAgBB8JwIC40DAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAgAAAAIAAAACAAAAAgBB8KAICw0CAAAAAgAAAAIAAAACAEHwoQgLDQIAAAACAAAAAgAAAAIAQfCiCAupBgIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAACAAAAAgAAAAIAAAACAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAIAAAACAAAAAgAAAAIAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAAAAAAEAAAACAAAAAwAAAAQAAAAAAAAABAAAAAQAAAAAAAAAAQAAAAIAAAADAAAABAAAAAEAAAAEAAAABAAAAAAAAAABAAAAAgAAAAMAAAAEAAAAAgAAAAQAAAAEAAAAAAAAAAEAAAACAAAAAwAAAAQAAAADAAAABAAAAAQAAAAAAAAAAQAAAAIAAAADAAAABAAAAAAAAAAEAEGkqQgL7QEBAAAAAgAAAAMAAAAEAAAAAQAAAAQAAAABAAAAAAAAAAEAAAACAAAAAwAAAAQAAAACAAAABAAAAAIAAAAAAAAAAQAAAAIAAAADAAAABAAAAAMAAAAEAAAAAwAAAAAAAAABAAAAAgAAAAMAAAAEAAAAAAAAAAIAAAADAAAAAAAAAAEAAAACAAAAAwAAAAQAAAABAAAAAgAAAAMAAAAAAAAAAQAAAAIAAAADAAAABAAAAAIAAAACAAAAAwAAAAAAAAABAAAAAgAAAAMAAAAEAAAAAwAAAAIAAAADAAAAAAAAAAEAAAACAAAAAwAAAAQAQZyrCAthAQAAAAAAAAABAAAAAgAAAAMAAAAEAAAAAQAAAAAAAAABAAAAAAAAAAEAAAACAAAAAwAAAAQAAAACAAAAAAAAAAEAAAAAAAAAAQAAAAIAAAADAAAABAAAAAMAAAAAAAAAAQBBlKwIC2kEAAAABAAAAAQAAAABAAAAAQAAAAEAAAABAAAAAQAAAAQAAAAEAAAABAAAAAIAAAACAAAAAgAAAAIAAAACAAAABAAAAAQAAAAEAAAAAwAAAAMAAAADAAAAAwAAAAMAAAAEAAAABAAAAAQAQZStCAtpBAAAAAAAAAAEAAAAAQAAAAEAAAABAAAAAQAAAAEAAAAEAAAAAQAAAAQAAAACAAAAAgAAAAIAAAACAAAAAgAAAAQAAAACAAAABAAAAAMAAAADAAAAAwAAAAMAAAADAAAABAAAAAMAAAAEAEGUrggLAQQAQaCuCAtdAQAAAAEAAAABAAAAAQAAAAEAAAAEAAAAAQAAAAEAAAACAAAAAgAAAAIAAAACAAAAAgAAAAQAAAACAAAAAgAAAAMAAAADAAAAAwAAAAMAAAADAAAABAAAAAMAAAADAEGUrwgLAQQAQaCvCAtdAQAAAAEAAAABAAAAAQAAAAEAAAAEAAAAAQAAAAEAAAACAAAAAgAAAAIAAAACAAAAAgAAAAQAAAACAAAAAgAAAAMAAAADAAAAAwAAAAMAAAADAAAABAAAAAMAAAADAEGcsAgLAQQAQbiwCAsFAQAAAAQAQdiwCAsFAgAAAAQAQfiwCAuFAwMAAAAEAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAABAAAAAQAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAAEAAAABAAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAQAAAAEAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAABAAAAAQAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAAEAAAABAAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAQAAAAEAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAABAAAAAQAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAAEAAAABAAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAQAAAAEAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAABAAAAAQAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAAEAAAABAAAAAMAAAADAAAAAwAAAAMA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")).arrayBuffer(), { instance: n } = await WebAssembly.instantiate(t, {}), r = n.exports;
		return { decode16(e, t, n, i) {
			let a = r.__heap_base.value, o = Math.ceil(a / 16) * 16, s = Math.ceil((o + e.length) / 16) * 16, c = s + t * n * 8;
			return c > r.memory.buffer.byteLength && r.memory.grow(Math.ceil((c - r.memory.buffer.byteLength) / 65536)), new Uint8Array(r.memory.buffer).set(e, o), Ct(r.decode_rgba16(o, t, n, i, s) === 1, "ASTC decode failed (invalid or HDR block)"), new Uint16Array(r.memory.buffer, s, t * n * 4).slice();
		} };
	})(), kt;
}
function jt(e, t) {
	let n = e.object(t);
	Ct(n && n.classId === bt.Texture2D, `${e.name}: ${t} is not a Texture2D`);
	let r = n.read(), i = r.m_StreamData.path ? e.stream(r.m_StreamData.path, Number(r.m_StreamData.offset), r.m_StreamData.size) : r["image data"];
	return Ct(wt[r.m_TextureFormat] || Ot.has(r.m_TextureFormat) || r.m_TextureFormat === Et || [
		Dt,
		3,
		4,
		5,
		14
	].includes(r.m_TextureFormat), `${r.m_Name}: texture format ${r.m_TextureFormat} is not supported`), {
		name: r.m_Name,
		width: r.m_Width,
		height: r.m_Height,
		format: r.m_TextureFormat,
		data: i.slice(),
		mipCount: r.m_MipCount
	};
}
function Mt(e) {
	if (e === 65535) return 15360;
	if (e < 4) return e << 8;
	let t = Math.clz32(e) - 16;
	return (e * 2 ** (t + 1) & 65535) >> 6 | 14 - t << 10;
}
function Nt({ data: e, width: t, height: n, name: r }) {
	let i = t * n;
	Ct(e.length >= i, `${r}: truncated alpha pixels`);
	let a = new Uint8Array(i * 4).fill(255);
	for (let t = 0; t < i; t++) a[t * 4 + 3] = e[t];
	return a;
}
async function Pt(e, t) {
	let { width: r, height: i, data: a } = e, o = wt[e.format], s = Ot.get(e.format), c;
	if (s || o && t.nativeAstc) {
		let [t, l] = s ?? [Tt[o], 16], u = o || 4, d = [], f = 0;
		for (let t = 0; t < (e.mipCount ?? 1); t++) {
			let n = Math.max(1, r >> t), o = Math.max(1, i >> t), s = Math.ceil(n / u) * Math.ceil(o / u) * l;
			Ct(f + s <= a.length, `${e.name}: truncated compressed mip ${t}`), d.push({
				data: a.subarray(f, f + s),
				width: n,
				height: o
			}), f += s;
		}
		c = new n.CompressedTexture(d, r, i, t), d.length > 1 && (c.minFilter = n.LinearMipmapLinearFilter);
	} else if (o) {
		let e = (await At()).decode16(a.subarray(0, Math.ceil(r / o) * Math.ceil(i / o) * 16), r, i, o);
		for (let t = 0; t < e.length; t++) e[t] = Mt(e[t]);
		c = new n.DataTexture(e, r, i, n.RGBAFormat, n.HalfFloatType);
	} else if (e.format === Et) {
		Ct(a.length >= r * i * 2, `${e.name}: RGB565 size mismatch`);
		let t = new Uint16Array(a.buffer, a.byteOffset, r * i), o = new Uint16Array(t.length * 4);
		for (let e = 0; e < t.length; e++) {
			let r = t[e];
			o[e * 4] = n.DataUtils.toHalfFloat((r >> 11 & 31) / 31), o[e * 4 + 1] = n.DataUtils.toHalfFloat((r >> 5 & 63) / 63), o[e * 4 + 2] = n.DataUtils.toHalfFloat((r & 31) / 31), o[e * 4 + 3] = n.DataUtils.toHalfFloat(1);
		}
		c = new n.DataTexture(o, r, i, n.RGBAFormat, n.HalfFloatType);
	} else if (e.format === Dt) c = new n.DataTexture(Nt(e), r, i);
	else {
		let t = new Uint8Array(r * i * 4), o = e.format === 3 ? 3 : 4;
		Ct(a.length >= r * i * o, `${e.name}: truncated pixels`);
		for (let n = 0; n < r * i; n++) {
			let r = n * o, i = n * 4, s = e.format === 5 ? [
				1,
				2,
				3,
				0
			] : e.format === 14 ? [
				2,
				1,
				0,
				3
			] : [
				0,
				1,
				2,
				3
			];
			for (let e = 0; e < 3; e++) t[i + e] = a[r + s[e]];
			t[i + 3] = o === 4 ? a[r + s[3]] : 255;
		}
		c = new n.DataTexture(t, r, i);
	}
	return c.name = e.name, c.flipY = !1, c.generateMipmaps = !1, c.colorSpace = n.NoColorSpace, c.needsUpdate = !0, c;
}
async function Ft(e) {
	if (e.format === Dt) return Nt(e);
	let { width: t, height: n, data: r } = e, i = wt[e.format], a = new Uint8Array(t * n * 4);
	if (i) {
		let e = (await At()).decode16(r, t, n, i);
		for (let t = 0; t < a.length; t++) a[t] = e[t] >> 8;
		return a;
	}
	let o = new Uint16Array(r.buffer, r.byteOffset, t * n);
	for (let e = 0; e < o.length; e++) {
		let t = o[e];
		a[e * 4] = Math.round((t >> 11 & 31) * 255 / 31), a[e * 4 + 1] = Math.round((t >> 5 & 63) * 255 / 63), a[e * 4 + 2] = Math.round((t & 31) * 255 / 31), a[e * 4 + 3] = 255;
	}
	return a;
}
var It = class {
	caps;
	payloads = /* @__PURE__ */ new Map();
	textures = /* @__PURE__ */ new Map();
	constructor(e) {
		this.caps = e;
	}
	register(e) {
		for (let [t, n] of Object.entries(e)) this.payloads.has(t) || this.payloads.set(t, n);
	}
	has(e) {
		return this.payloads.has(e) || this.textures.has(e);
	}
	payload(e) {
		return this.payloads.get(e) ?? null;
	}
	define(e, t) {
		this.textures.has(e) || this.textures.set(e, t());
	}
	loadAsync(e) {
		let t = this.textures.get(e);
		if (!t) {
			let n = this.payloads.get(e);
			Ct(n, `original texture ${e} was not delivered with its part`), t = Pt(n, this.caps), this.textures.set(e, t);
		}
		return t;
	}
	dispose() {
		for (let e of this.textures.values()) e.then((e) => e.dispose());
		this.textures.clear(), this.payloads.clear();
	}
}, Lt = null;
function Rt(e) {
	return Lt ??= new It(e ?? { nativeAstc: !1 }), Lt;
}
function zt(e) {
	return { nativeAstc: e.extensions.has("WEBGL_compressed_texture_astc") };
}
//#endregion
//#region src/original/hairRecolor.ts
var Bt = Float64Array.from({ length: 256 }, (e, t) => {
	let n = t / 255;
	return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
});
function Vt(e, t, n, r, i) {
	let a = Bt[e], o = Bt[t], s = Bt[n], c = (.4124 * a + .3576 * o + .1805 * s) / .95047, l = .2126 * a + .7152 * o + .0722 * s, u = (.0193 * a + .1192 * o + .9505 * s) / 1.08883, d = (e) => e > .008856 ? Math.cbrt(e) : 7.787 * e + 16 / 116, f = d(c), p = d(l), m = d(u);
	r[i] = 116 * p - 16, r[i + 1] = 500 * (f - p), r[i + 2] = 200 * (p - m);
}
function Ht(e, t, n, r, i) {
	let a = (e + 16) / 116, o = a + t / 500, s = a - n / 200, c = (e) => e ** 3 > .008856 ? e ** 3 : (e - 16 / 116) / 7.787, l = c(o) * .95047, u = c(a), d = c(s) * 1.08883, f = (e) => {
		let t = e <= .0031308 ? 12.92 * e : 1.055 * Math.max(e, 0) ** (1 / 2.4) - .055;
		return Math.max(0, Math.min(255, Math.round(t * 255)));
	};
	r[i] = f(3.2406 * l - 1.5372 * u - .4986 * d), r[i + 1] = f(-.9689 * l + 1.8758 * u + .0415 * d), r[i + 2] = f(.0557 * l - .204 * u + 1.057 * d);
}
function Ut(e, t, n, r, i = new Uint8Array(e * t)) {
	for (let a = 0; a + 2 < r.length; a += 3) {
		let o = n[r[a] * 2] * e, s = n[r[a] * 2 + 1] * t, c = n[r[a + 1] * 2] * e, l = n[r[a + 1] * 2 + 1] * t, u = n[r[a + 2] * 2] * e, d = n[r[a + 2] * 2 + 1] * t, f = (c - o) * (d - s) - (l - s) * (u - o);
		if (f === 0) continue;
		let p = Math.max(0, Math.floor(Math.min(o, c, u))), m = Math.min(e - 1, Math.ceil(Math.max(o, c, u))), h = Math.max(0, Math.floor(Math.min(s, l, d))), g = Math.min(t - 1, Math.ceil(Math.max(s, l, d)));
		for (let t = h; t <= g; t++) for (let n = p; n <= m; n++) {
			let r = n + .5, a = t + .5, p = ((c - r) * (d - a) - (l - a) * (u - r)) / f, m = ((u - r) * (s - a) - (d - a) * (o - r)) / f;
			p >= 0 && m >= 0 && p + m <= 1 && (i[t * e + n] = 1);
		}
	}
	return i;
}
function Wt(e, t) {
	let n = 0;
	for (let e = 0; e < t.length; e++) t[e] && n++;
	let r = new Float32Array(n * 3), i = 0;
	for (let n = 0; n < t.length; n++) t[n] && Vt(e.data[n * 4], e.data[n * 4 + 1], e.data[n * 4 + 2], r, 3 * i++);
	return r;
}
function Gt(e) {
	let t = e.length / 3, n = new Float32Array(t);
	for (let r = 0; r < t; r++) n[r] = e[r * 3];
	n.sort();
	let r = n[Math.floor(t * .2)], i = n[Math.min(t - 1, Math.floor(t * .8))], a = (r + i) / 2;
	for (let e = 0; e < 30; e++) {
		let e = 0, o = 0, s = 0, c = 0;
		for (let r = 0; r < t; r++) n[r] < a ? (e += n[r], o++) : (s += n[r], c++);
		o && (r = e / o), c && (i = s / c);
		let l = (r + i) / 2;
		if (Math.abs(l - a) < .001) break;
		a = l;
	}
	return a;
}
function Kt(e, t, n) {
	let r = new Float32Array(e.length / 3), i = 0;
	for (let n = 0; n < e.length; n += 3) t(e[n]) && (r[i++] = e[n]);
	let a = r.subarray(0, i);
	if (a.length === 0) throw Error("a hair tone covers no texel");
	a.sort();
	let o = a[Math.min(a.length - 1, Math.floor(n / 100 * a.length))];
	for (let n of [2, Infinity]) {
		let r = 0, i = 0, a = 0;
		for (let s = 0; s < e.length; s += 3) t(e[s]) && Math.abs(e[s] - o) <= n && (r += e[s + 1], i += e[s + 2], a++);
		if (a) return {
			L: o,
			a: r / a,
			b: i / a
		};
	}
	throw Error("unreachable");
}
function qt(e) {
	let t = Gt(e);
	if (!e.some((e, n) => n % 3 == 0 && e < t)) {
		let t = Kt(e, () => !0, 50);
		return {
			dark: t,
			main: t,
			high: t
		};
	}
	return {
		dark: Kt(e, (e) => e < t, 50),
		main: Kt(e, (e) => e >= t, 50),
		high: Kt(e, (e) => e >= t, 99)
	};
}
function Jt(e, t) {
	let n = Wt(e, t);
	if (n.length === 0) throw Error("the hair covers no texel");
	let r = Gt(n), i = Kt(n, (e) => e >= r, 50), a = new Uint32Array(n.length / 3), o = 0;
	for (let e = 0; e < n.length; e += 3) {
		let t = n[e + 1], r = n[e + 2];
		(Math.hypot(t, r) <= 12 || Math.hypot(t - i.a, r - i.b) <= 35) && (a[o++] = e);
	}
	if (o >= a.length * .5 && o < a.length) {
		for (let e = 0; e < o; e++) {
			let t = a[e];
			n[3 * e] = n[t], n[3 * e + 1] = n[t + 1], n[3 * e + 2] = n[t + 2];
		}
		n = n.subarray(0, o * 3);
	}
	return qt(n);
}
var Yt = .12, Xt = 12;
function Zt(e, t) {
	let n = Wt(e, t), r = n.length / 3;
	if (r === 0) throw Error("the hair covers no texel");
	let i = 0, a = 0;
	for (let e = 0; e < r; e++) i += n[e * 3 + 1], a += n[e * 3 + 2];
	i /= r, a /= r;
	let o = 0, s = 0, c = 0;
	for (let e = 0; e < r; e++) {
		let t = n[e * 3 + 1] - i, r = n[e * 3 + 2] - a;
		o += t * t, s += t * r, c += r * r;
	}
	let l = .5 * Math.atan2(2 * s, o - c), u = Math.cos(l), d = Math.sin(l), f = new Float32Array(r);
	for (let e = 0; e < r; e++) f[e] = (n[e * 3 + 1] - i) * u + (n[e * 3 + 2] - a) * d;
	let p = f.slice().sort(), m = p[Math.floor(r * .2)], h = p[Math.floor(r * .8)], g = [[0, 0], [0, 0]], _ = new Uint8Array(r);
	for (let e = 0; e < r; e++) _[e] = +(f[e] >= (m + h) / 2);
	for (let e = 0; e < 30; e++) {
		let e = [[
			0,
			0,
			0
		], [
			0,
			0,
			0
		]];
		for (let t = 0; t < r; t++) {
			let r = e[_[t]];
			r[0] += n[t * 3 + 1], r[1] += n[t * 3 + 2], r[2]++;
		}
		for (let t of [0, 1]) e[t][2] && (g[t] = [e[t][0] / e[t][2], e[t][1] / e[t][2]]);
		let t = 0;
		for (let e = 0; e < r; e++) {
			let r = n[e * 3 + 1], i = n[e * 3 + 2], a = Math.hypot(r - g[0][0], i - g[0][1]) <= Math.hypot(r - g[1][0], i - g[1][1]) ? 0 : 1;
			a !== _[e] && (_[e] = a, t++);
		}
		if (!t) break;
	}
	let v = 0;
	for (let e = 0; e < r; e++) v += _[e];
	let y = Math.min(v, r - v) / r, b = Math.hypot(g[0][0] - g[1][0], g[0][1] - g[1][1]);
	return y < Yt || b < Xt ? {
		groups: [{
			a: i,
			b: a,
			tones: qt(n)
		}],
		sigma: 1
	} : {
		groups: [0, 1].map((e) => {
			let t = new Float32Array((e ? v : r - v) * 3), i = 0;
			for (let a = 0; a < r; a++) _[a] === e && (t[i++] = n[a * 3], t[i++] = n[a * 3 + 1], t[i++] = n[a * 3 + 2]);
			return {
				a: g[e][0],
				b: g[e][1],
				tones: qt(t)
			};
		}),
		sigma: .3 * b
	};
}
var Qt = (e, t, n) => e + (t - e) * n, $t = 1.5;
function en(e, t, n, r) {
	let i = [
		n.dark,
		n.main,
		n.high
	], a = [
		t.dark.L,
		t.main.L,
		t.high.L
	];
	a[0] = Math.min(a[0], a[1] - .5), a[2] = Math.max(a[2], a[1] + .5);
	let o = [
		n.main.L - Math.min(Math.max(.5, n.main.L - n.dark.L), (a[1] - a[0]) * $t),
		n.main.L,
		n.main.L + Math.min(Math.max(.5, n.high.L - n.main.L), (a[2] - a[1]) * $t)
	];
	if (e <= a[0]) {
		let t = Math.min(1.6, Math.max(.4, (o[1] - o[0]) / (a[1] - a[0])));
		r[0] = o[0] + (e - a[0]) * t, r[1] = i[0].a, r[2] = i[0].b;
	} else if (e >= a[2]) r[0] = o[2] + (e - a[2]), r[1] = i[2].a, r[2] = i[2].b;
	else {
		let t = e < a[1] ? 0 : 1, n = (e - a[t]) / (a[t + 1] - a[t]);
		r[0] = Qt(o[t], o[t + 1], n), r[1] = Qt(i[t].a, i[t + 1].a, n), r[2] = Qt(i[t].b, i[t + 1].b, n);
	}
}
var tn = 5, nn = 8, rn = 10;
function an(e, t) {
	let n = Wt(e, t), r = n.length / 3;
	if (r === 0) return null;
	let i = new Float32Array(r), a = (e) => {
		for (let t = 0; t < r; t++) i[t] = n[t * 3 + e];
		return i.sort()[r >> 1];
	};
	return {
		L: a(0),
		a: a(1),
		b: a(2)
	};
}
function on(e, t, n) {
	return {
		tones: Array.from({ length: 256 }, (n, r) => {
			let i = (e, t) => ({
				L: Qt(e.L, t.L, r / 255),
				a: Qt(e.a, t.a, r / 255),
				b: Qt(e.b, t.b, r / 255)
			});
			return {
				dark: i(e.dark, t.dark),
				main: i(e.main, t.main),
				high: i(e.high, t.high)
			};
		}),
		index: n
	};
}
function sn(e, t, n, r) {
	let i = n.map((t) => ({
		pixels: e.data.slice(),
		index: "index" in t ? t.index : null,
		tones: "index" in t ? t.tones : [t]
	})), a = "groups" in t ? t.groups : [{
		a: 0,
		b: 0,
		tones: t
	}], o = "groups" in t ? t.sigma : 1, { width: s, height: c } = e, l = (e, t) => Math.hypot(e.L - t.L, e.a - t.a, e.b - t.b) < rn, u = r && !a.some((e) => [
		e.tones.dark,
		e.tones.main,
		e.tones.high
	].some((e) => l(e, r.from))) ? r : null, d = new Float32Array(s * c * 3);
	for (let t = 0; t < s * c; t++) Vt(e.data[t * 4], e.data[t * 4 + 1], e.data[t * 4 + 2], d, t * 3);
	let f = /* @__PURE__ */ new Float32Array(3), p = /* @__PURE__ */ new Float32Array(3), m = NaN;
	for (let e = 0; e < c; e++) for (let t = 0; t < s; t++) {
		let n = e * s + t, r = d[n * 3], l = 0, h = 0;
		for (let n = -2; n <= 2; n++) {
			let i = e + n;
			if (!(i < 0 || i >= c)) for (let e = -2; e <= 2; e++) {
				let n = t + e;
				if (n < 0 || n >= s) continue;
				let a = d[(i * s + n) * 3], o = a === r ? 1 : Math.exp(-((a - r) ** 2) / 12.5);
				l += o * a, h += o;
			}
		}
		let g = Math.fround(l / h), _ = g === m && r === d[n * 3 - 3] && d[n * 3 + 1] === d[n * 3 - 2] && d[n * 3 + 2] === d[n * 3 - 1];
		m = g, f[0] = g, f[1] = d[n * 3 + 1], f[2] = d[n * 3 + 2];
		for (let { pixels: e, tones: t, index: r } of i) {
			let i = r ? r[n] : 0;
			if (_ && (!r || i === r[n - 1])) {
				for (let t = 0; t < 3; t++) e[n * 4 + t] = e[n * 4 - 4 + t];
				continue;
			}
			let s = 0, c = 0, l = 0, m = 0;
			for (let e of a) {
				let n = Math.hypot(f[1] - e.a, f[2] - e.b), r = a.length === 1 ? 1 : Math.exp(-(n * n) / (2 * o * o)) + 1e-9;
				en(f[0], e.tones, t[i], p), s += r * p[0], c += r * p[1], l += r * p[2], m += r;
			}
			let h = s / m, g = c / m, v = l / m;
			if (u) {
				let e = Math.hypot(d[n * 3] - u.from.L, d[n * 3 + 1] - u.from.a, d[n * 3 + 2] - u.from.b), t = Math.min(1, Math.max(0, (nn - e) / (nn - tn)));
				h += (u.to.L - h) * t, g += (u.to.a - g) * t, v += (u.to.b - v) * t;
			}
			Ht(Math.min(100, Math.max(0, h)), g, v, e, n * 4);
		}
	}
	return i.map((e) => e.pixels);
}
//#endregion
//#region src/original/faceConform.ts
var cn = .02, ln = [-.045, -.03], un = 6, dn = 5e-4, fn = .04, pn = 20;
function mn(e) {
	let t = (t) => `${Math.round(e[t * 3] / 2e-5)},${Math.round(e[t * 3 + 1] / 2e-5)},${Math.round(e[t * 3 + 2] / 2e-5)}`, n = /* @__PURE__ */ new Map(), r = new Int32Array(e.length / 3);
	for (let e = 0; e < r.length; e++) {
		let i = t(e);
		n.has(i) || n.set(i, e), r[e] = n.get(i);
	}
	return r;
}
function hn(e) {
	let t = mn(e.positions), n = /* @__PURE__ */ new Map(), r = e.triangles;
	for (let e = 0; e + 2 < r.length; e += 3) {
		let i = [
			t[r[e]],
			t[r[e + 1]],
			t[r[e + 2]]
		];
		for (let [e, t] of [
			[i[0], i[1]],
			[i[1], i[2]],
			[i[2], i[0]]
		]) {
			if (e === t) continue;
			let r = e < t ? `${e},${t}` : `${t},${e}`;
			n.set(r, (n.get(r) ?? 0) + 1);
		}
	}
	let i = /* @__PURE__ */ new Map();
	for (let [e, t] of n) {
		if (t !== 1) continue;
		let [n, r] = e.split(",").map(Number);
		i.set(n, [...i.get(n) ?? [], r]), i.set(r, [...i.get(r) ?? [], n]);
	}
	let a = /* @__PURE__ */ new Set(), o = [];
	for (let e of i.keys()) {
		if (a.has(e)) continue;
		let t = [], n = -1, r = e;
		for (; r !== void 0 && !a.has(r);) {
			a.add(r), t.push(r);
			let e = (i.get(r) ?? []).filter((e) => e !== n && !a.has(e));
			n = r, r = e[0];
		}
		o.push(t);
	}
	return o;
}
function gn(e) {
	let t = [], r = -1;
	for (let i of hn(e)) {
		let a = new n.Box3();
		for (let t of i) a.expandByPoint(new n.Vector3(e.positions[t * 3], e.positions[t * 3 + 1], e.positions[t * 3 + 2]));
		let o = a.getSize(new n.Vector3()), s = o.x + o.y + o.z;
		s > r && (r = s, t = i);
	}
	return t;
}
var _n = (e, t, r = new n.Vector3()) => r.set(e[t * 3], e[t * 3 + 1], e[t * 3 + 2]);
function vn(e, t, r) {
	let i = t.map((t) => _n(e, t, new n.Vector3())), a = (e) => e.clone().sub(r.center).dot(r.up), o = 0;
	for (let e = 1; e < i.length; e++) a(i[e]) > a(i[o]) && (o = e);
	let s = [...i.slice(o), ...i.slice(0, o)], c = Math.max(1, Math.floor(s.length / 4)), l = (e) => e.reduce((e, t) => e + t.clone().sub(r.center).dot(r.across), 0) / e.length;
	l(s.slice(1, c + 1)) < l(s.slice(-c)) && (s = [s[0], ...s.slice(1).reverse()]);
	let u = [0];
	for (let e = 1; e <= s.length; e++) u.push(u[e - 1] + s[e - 1].distanceTo(s[e % s.length]));
	let d = u[s.length];
	return {
		points: s,
		share: u.slice(0, s.length).map((e) => e / d),
		total: d,
		order: [...t.slice(o), ...t.slice(0, o)]
	};
}
function yn(e, t) {
	let r = [], i = t.points.length;
	for (let e = 0; e < i; e++) {
		let n = t.points[e], a = t.points[(e + 1) % i], o = Math.max(1, Math.ceil(n.distanceTo(a) / dn));
		for (let e = 0; e < o; e++) r.push(n.clone().lerp(a, e / o));
	}
	let a = r.length, o = Math.max(2, Math.ceil(fn / dn)), s = (e, t) => {
		let i = r[e % a], o = r[(e + t) % a], s = new n.Vector3().subVectors(o, i), c = new n.Vector3(), l = s.lengthSq() || 1, u = 0;
		for (let n = 1; n < t; n++) {
			let t = r[(e + n) % a], o = Math.min(1, Math.max(0, c.subVectors(t, i).dot(s) / l));
			u = Math.max(u, c.copy(i).addScaledVector(s, o).distanceToSquared(t));
		}
		return u;
	}, c = e.length, l = [], u = [];
	for (let e = 0; e < c; e++) l.push(new Float64Array(a).fill(Infinity)), u.push(new Int32Array(a).fill(-1));
	l[0][0] = e[0].distanceToSquared(r[0]);
	for (let t = 1; t < c; t++) {
		let n = e[t];
		for (let e = 0; e < a; e++) {
			let i = l[t - 1][e];
			if (Number.isFinite(i)) for (let c = 1; c <= o && e + c < a; c++) {
				let a = i + n.distanceToSquared(r[e + c]) + pn * s(e, c);
				a < l[t][e + c] && (l[t][e + c] = a, u[t][e + c] = e);
			}
		}
	}
	let d = -1, f = Infinity;
	for (let e = 0; e < a; e++) {
		let t = l[c - 1][e];
		if (!Number.isFinite(t) || a - e > o) continue;
		let n = t + pn * s(e, a - e);
		n < f && (f = n, d = e);
	}
	if (d < 0) return e.map((e) => e.clone());
	let p = Array(c);
	for (let e = c - 1, t = d; e >= 0; t = u[e][t], e--) p[e] = t;
	return p.map((e) => r[e].clone());
}
function bn(e, t) {
	let n = e.points.length, r = 0;
	for (; r + 1 < n && e.share[r + 1] <= t;) r++;
	let i = (r + 1) % n, a = i === 0 ? 1 : e.share[i], o = a > e.share[r] ? (t - e.share[r]) / (a - e.share[r]) : 0;
	return e.points[r].clone().lerp(e.points[i], Math.min(1, Math.max(0, o)));
}
function xn(e, t, r, i, a = {}) {
	let o = gn(t), s = gn(r);
	if (o.length < 3 || s.length < 3) return e;
	let c = vn(t.positions, o, i), l = vn(r.positions, s, i), u = (e) => {
		let t = new n.Vector3(), r = Infinity, i = l.points.length, a = new n.Vector3(), o = new n.Vector3();
		for (let n = 0; n < i; n++) {
			let s = l.points[n], c = l.points[(n + 1) % i];
			a.subVectors(c, s);
			let u = Math.min(1, Math.max(0, o.subVectors(e, s).dot(a) / (a.lengthSq() || 1)));
			o.copy(s).addScaledVector(a, u);
			let d = o.distanceTo(e);
			d < r && (r = d, t = o.clone());
		}
		return t;
	}, d = a.match ? [] : yn(c.points, l), f = c.points.map((e, t) => {
		let n = e.clone().sub(i.center).dot(i.up), r = Math.min(1, Math.max(0, (n - ln[0]) / (ln[1] - ln[0])));
		return {
			p: e,
			move: (a.match === "nearest" ? u(e) : a.match === "length" ? bn(l, c.share[t]) : d[t].clone()).sub(e).multiplyScalar(r)
		};
	}), p = new Set(o), m = (e) => e.clone().sub(i.center).dot(i.up), h = [], g = ln[0];
	for (let e of hn(t)) {
		if (e.some((e) => p.has(e))) continue;
		let n = e.map((e) => _n(t.positions, e)), r = Math.min(...n.map(m));
		r < g && (g = r, h = n);
	}
	for (let e of h) f.push({
		p: e,
		move: new n.Vector3()
	});
	let _ = e.slice(), v = new n.Vector3();
	for (let t = 0; t < e.length / 3; t++) {
		if (a.follow && !a.follow[t]) continue;
		_n(e, t, v);
		let r = f.map((e) => ({
			m: e,
			d2: e.p.distanceToSquared(v)
		})).sort((e, t) => e.d2 - t.d2).slice(0, un), i = Math.sqrt(r[0].d2);
		if (i >= cn || r[0].d2 < 1e-12 && r[0].m.move.lengthSq() === 0) continue;
		let o = 1 - i / cn, s = o * o * (3 - 2 * o), c = new n.Vector3(), l = 0;
		for (let { m: e, d2: t } of r) {
			let n = 1 / (t + 1e-8);
			c.addScaledVector(e.move, n), l += n;
		}
		v.addScaledVector(c, s / l), _[t * 3] = v.x, _[t * 3 + 1] = v.y, _[t * 3 + 2] = v.z;
	}
	return _;
}
//#endregion
//#region src/original/skinRecolor.ts
var Sn = 5, Cn = 9;
function wn(e) {
	let t = Number.parseInt(e.replace(/^#/, "").slice(0, 6), 16), n = /* @__PURE__ */ new Float32Array(3);
	return Vt(t >> 16 & 255, t >> 8 & 255, t & 255, n, 0), [
		n[0],
		n[1],
		n[2]
	];
}
function Tn(e, t, n) {
	let r = [
		t.default,
		t.shadow1,
		t.shadow2
	].map(wn), i = [
		n.default,
		n.shadow1,
		n.shadow2
	].map(wn), a = e.data.slice(), o = /* @__PURE__ */ new Float32Array(3), s = /* @__PURE__ */ new Uint8Array(3);
	for (let t = 0; t < e.width * e.height; t++) {
		Vt(e.data[t * 4], e.data[t * 4 + 1], e.data[t * 4 + 2], o, 0);
		let n = Infinity, c = 0, l = 0;
		for (let e = 0; e < 2; e++) {
			let t = r[e], i = r[e + 1], a = [
				i[0] - t[0],
				i[1] - t[1],
				i[2] - t[2]
			], s = a[0] * a[0] + a[1] * a[1] + a[2] * a[2] || 1, u = Math.min(1, Math.max(0, ((o[0] - t[0]) * a[0] + (o[1] - t[1]) * a[1] + (o[2] - t[2]) * a[2]) / s)), d = Math.hypot(o[0] - (t[0] + u * a[0]), o[1] - (t[1] + u * a[1]), o[2] - (t[2] + u * a[2]));
			d < n && (n = d, c = e, l = u);
		}
		if (n >= Cn) continue;
		let u = Math.min(1, (Cn - n) / (Cn - Sn)), d = r[c], f = r[c + 1], p = i[c], m = i[c + 1], h = [
			0,
			1,
			2
		].map((e) => p[e] + l * (m[e] - p[e]) - (d[e] + l * (f[e] - d[e])));
		Ht(o[0] + h[0], o[1] + h[1], o[2] + h[2], s, 0);
		for (let n = 0; n < 3; n++) a[t * 4 + n] = Math.round(e.data[t * 4 + n] + u * (s[n] - e.data[t * 4 + n]));
	}
	return a;
}
//#endregion
//#region src/original/faceHairShadow.ts
var En = 720, Dn = 5e-4, On = 50 * Math.PI / 180, kn = 75 * Math.PI / 180, An = -.0015, jn = .0015, Mn = 5e-4, Nn = .002, Pn = 3, Fn = 2;
function In(e, t) {
	let n = [
		[],
		[],
		[]
	];
	for (let r = 0; r < t.length; r++) if (t[r]) for (let t = 0; t < 3; t++) n[t].push(e.data[r * 4 + t]);
	if (n[0].length === 0) throw Error("no texel to take a colour from");
	return n.map((e) => e.sort((e, t) => e - t)[e.length >> 1]);
}
function Ln(e, t, n, r, i, a, o) {
	for (let s = 0; s + 2 < r.length; s += 3) {
		let c = r[s], l = r[s + 1], u = r[s + 2], d = n[c * 2] * e, f = n[c * 2 + 1] * t, p = n[l * 2] * e, m = n[l * 2 + 1] * t, h = n[u * 2] * e, g = n[u * 2 + 1] * t, _ = (p - d) * (g - f) - (m - f) * (h - d);
		if (_ === 0) continue;
		let v = Math.max(0, Math.floor(Math.min(d, p, h))), y = Math.min(e - 1, Math.ceil(Math.max(d, p, h))), b = Math.max(0, Math.floor(Math.min(f, m, g))), x = Math.min(t - 1, Math.ceil(Math.max(f, m, g)));
		for (let t = b; t <= x; t++) for (let n = v; n <= y; n++) {
			let r = n + .5, s = t + .5, v = ((p - r) * (g - s) - (m - s) * (h - r)) / _, y = ((h - r) * (f - s) - (g - s) * (d - r)) / _, b = 1 - v - y;
			if (v < 0 || y < 0 || b < 0) continue;
			let x = t * e + n;
			o[x] = 1;
			for (let e = 0; e < 3; e++) a[x * 3 + e] = v * i[c * 3 + e] + y * i[l * 3 + e] + b * i[u * 3 + e];
		}
	}
}
function Rn(e, t, r, i, a = new n.Vector3()) {
	a.set(t, r, i).sub(e.center);
	let o = a.dot(e.up), s = a.dot(e.across), c = a.dot(e.front);
	return {
		angle: Math.atan2(s, c),
		h: o,
		r: Math.hypot(s, c)
	};
}
function zn(e, t, r, i, a) {
	let o = new Float32Array(En * a), s = new n.Vector3(), c = (n) => {
		let r = Rn(e, t[n * 3], t[n * 3 + 1], t[n * 3 + 2], s);
		return {
			x: (r.angle + Math.PI) / (2 * Math.PI) * En,
			y: (r.h - i) / Dn,
			r: r.r
		};
	};
	for (let e = 0; e + 2 < r.length; e += 3) {
		let t = c(r[e]), n = c(r[e + 1]), i = c(r[e + 2]);
		if (Math.max(t.x, n.x, i.x) - Math.min(t.x, n.x, i.x) > En / 2) continue;
		let s = (n.x - t.x) * (i.y - t.y) - (n.y - t.y) * (i.x - t.x), l = Math.max(0, Math.floor(Math.min(t.x, n.x, i.x))), u = Math.min(En - 1, Math.ceil(Math.max(t.x, n.x, i.x))), d = Math.max(0, Math.floor(Math.min(t.y, n.y, i.y))), f = Math.min(a - 1, Math.ceil(Math.max(t.y, n.y, i.y)));
		for (let e = d; e <= f; e++) for (let r = l; r <= u; r++) {
			let a;
			if (Math.abs(s) < 1e-9) a = Math.max(t.r, n.r, i.r);
			else {
				let o = r + .5, c = e + .5, l = ((n.x - o) * (i.y - c) - (n.y - c) * (i.x - o)) / s, u = ((i.x - o) * (t.y - c) - (i.y - c) * (t.x - o)) / s, d = 1 - l - u;
				if (l < -.5 || u < -.5 || d < -.5) continue;
				a = Math.max(0, l) * t.r + Math.max(0, u) * n.r + Math.max(0, d) * i.r;
			}
			let c = e * En + r;
			a > o[c] && (o[c] = a);
		}
	}
	return o;
}
function Bn(e) {
	let { color: t, shadow: r, skin: i, frame: a, faceAt: o, region: s, hairMap: c, h0: l, rows: u } = e, d = t.data.slice(), f = new n.Vector3(), p = (e) => {
		let n = 0, a = 0;
		for (let o = 0; o < 3; o++) {
			let s = r.data[e * 4 + o] - i[o];
			n += (t.data[e * 4 + o] - i[o]) * s, a += s * s;
		}
		return a < 1 ? 0 : Math.min(1, Math.max(0, n / a));
	}, m = [];
	for (let e = 0; e < s.length; e++) s[e] && m.push({
		i: e,
		...Rn(a, o[e * 3], o[e * 3 + 1], o[e * 3 + 2], f)
	});
	if (m.length === 0) return d;
	let h = m.filter((e) => Math.abs(e.angle) < On), g = h.length ? Math.min(...h.map((e) => e.h)) : 0, _ = h.length ? Math.max(...h.map((e) => e.h)) : 0, v = Math.max(1, Math.ceil((_ - g) / .001) + 1), y = Array.from({ length: v }, () => []);
	for (let e of h) y[Math.floor((e.h - g) / .001)].push(p(e.i));
	let b = y.map((e) => e.length ? e.sort((e, t) => e - t)[Math.floor(e.length * .9)] : NaN), x = b.map((e, t) => {
		let n = [
			b[t - 1],
			b[t],
			b[t + 1]
		].filter((e) => e !== void 0 && Number.isFinite(e));
		return n.length ? n.reduce((e, t) => e + t, 0) / n.length : 0;
	}), S = (e) => e < g || e > _ || !h.length ? 0 : x[Math.floor((e - g) / .001)], C = (e) => Math.min(En - 1, Math.max(0, Math.floor((e + Math.PI) / (2 * Math.PI) * En))), w = new Float32Array(En * u);
	for (let e of m) {
		let t = Math.floor((e.h - l) / Dn);
		if (t < 0 || t >= u) continue;
		let n = t * En + C(e.angle);
		e.r > w[n] && (w[n] = e.r);
	}
	let T = new Float64Array(En).fill(NaN), E = Math.ceil(Nn / Dn);
	for (let e = 0; e < En; e++) {
		let t = Infinity, n = !1;
		for (let r = 0; r < u; r++) {
			let i = w[r * En + e];
			if (!i || (n = !0, c[r * En + e] < i + Mn)) continue;
			let a = !0;
			for (let t = 1; t <= E && r + t < u; t++) {
				let n = w[(r + t) * En + e];
				if (n && c[(r + t) * En + e] < n + Mn) {
					a = !1;
					break;
				}
			}
			if (a) {
				t = l + r * Dn;
				break;
			}
		}
		n && (T[e] = t);
	}
	let D = _ + An + jn, O = Array.from(T, (e) => Number.isNaN(e) ? NaN : Math.min(e, D)), k = O.map((e, t) => {
		if (Number.isNaN(e)) return e;
		let n = [];
		for (let e = -4; e <= 4; e++) {
			let r = O[t + e];
			r !== void 0 && !Number.isNaN(r) && n.push(r);
		}
		return n.sort((e, t) => e - t), n[n.length >> 1];
	}), A = k.map((e, t) => {
		if (Number.isNaN(e)) return e;
		let n = 0, r = 0;
		for (let e = -3 * Pn; e <= 3 * Pn; e++) {
			let i = k[t + e];
			if (i === void 0 || Number.isNaN(i)) continue;
			let a = Math.exp(-(e * e) / (2 * Pn * Pn));
			n += a * i, r += a;
		}
		return n / r;
	}), j = new Float32Array(s.length);
	for (let e of m) {
		let t = Math.min(1, Math.max(0, (Math.abs(e.angle) - On) / (kn - On))), n = A[C(e.angle)];
		if (Number.isNaN(n) || t >= 1) continue;
		let r = Math.min(1, Math.max(0, (e.h - (n - An)) / jn + .5));
		j[e.i] = r * r * (3 - 2 * r) * S(e.h) * (1 - t);
	}
	let { width: M, height: N } = t, P = (e, t, n) => {
		let r = new Float32Array(e.length);
		for (let i of m) {
			let a = i.i % M, o = (i.i - a) / M, c = 0, l = 0;
			for (let r = -2; r <= Fn; r++) {
				let i = a + r * t, u = o + r * n;
				if (i < 0 || u < 0 || i >= M || u >= N) continue;
				let d = u * M + i;
				s[d] && (c += e[d], l++);
			}
			r[i.i] = l ? c / l : e[i.i];
		}
		return r;
	}, F = P(P(j, 1, 0), 0, 1);
	for (let e of m) {
		let t = F[e.i];
		for (let n = 0; n < 3; n++) d[e.i * 4 + n] = Math.round(i[n] + t * (r.data[e.i * 4 + n] - i[n]));
	}
	return d;
}
var Vn = (e, t) => Math.max(1, Math.ceil((t - e) / Dn)), Hn = "borrowed-hair:", Un = "borrowed-body:", Wn = ["_MainTex", "_ShadowTex"], Gn = 18, Kn = 36, qn = .0015, Jn = [-.004, .012], Yn = /* @__PURE__ */ new WeakMap(), Xn = (e) => e.startsWith(Hn), Zn = (e) => e.startsWith(Un);
function Qn(e, t) {
	if (!e) throw Error(t);
}
var $n = (e) => -e;
async function er(e, t, n, r, i = null, a = null) {
	let o = t.role;
	Qn(o, "a borrowed part needs the part set's role"), Qn(r !== o.characterId, "a character cannot borrow its own parts");
	let s = await e.roleIndex(r, a ?? await e.characterUnit(r)), c = i ?? (n === "hair" ? s.role.hairCostume3dId : n === "body" ? s.role.bodyCostume3dId : null);
	Qn(c != null, `character ${r}: a borrowed head needs its costume3dId`);
	let l = $n(c), u = t.registry.find((e) => e.partType === n && e.costume3dId === l);
	if (u) return u;
	let d = s.registry.find((e) => e.partType === n && e.costume3dId === c);
	Qn(d?.bundlePath, `character ${r} has no ${n} ${c}`), n === "head" && Qn(d.headCostume3dAssetbundleType?.toLowerCase() === "head_and_hair", `head ${c} of character ${r} is not a complete head (head_and_hair)`);
	let f = t.registry.find((e) => e.partType === "hair" && e.costume3dId === o.hairCostume3dId);
	Qn(f?.bundlePath, `role ${o.characterId} has no default hair bundle`);
	let p = Yn.get(t) ?? /* @__PURE__ */ new Map();
	Yn.set(t, p);
	let m = n === "body" ? Un : Hn, h = (e) => `${m}${o.characterId}:${r}:${e}`, g = n === "body" && s.role.skinColors && o.skinColors ? {
		from: s.role.skinColors,
		to: o.skinColors
	} : null;
	p.set(h(d.packagePath), {
		source: d,
		palette: f,
		roleCharacterId: o.characterId,
		skin: g
	});
	let _ = d.headTypeVariants ? Object.fromEntries(Object.entries(d.headTypeVariants).flatMap(([e, t]) => t ? (p.set(h(t.packagePath), {
		source: {
			...d,
			bundlePath: t.bundlePath,
			packagePath: t.packagePath
		},
		palette: f,
		roleCharacterId: o.characterId
	}), [[e, {
		bundlePath: t.bundlePath,
		packagePath: h(t.packagePath)
	}]]) : [])) : null, v = {
		...d,
		characterId: o.characterId,
		unit: o.unit,
		costume3dId: l,
		packagePath: h(d.packagePath),
		headTypeVariants: _
	};
	return t.registry = [...t.registry, v], v;
}
async function tr(e, t, n) {
	let r = Yn.get(t)?.get(n.packagePath);
	Qn(r, `no source for borrowed body ${n.packagePath}`);
	let i = await e.build(r.source), a = r.skin, o = i.materialSlots ?? [], s = /* @__PURE__ */ new Map(), c = a ? o.map((e) => ({
		...e,
		rawMaterial: {
			...e.rawMaterial,
			textureProperties: e.rawMaterial.textureProperties.map((e) => {
				if (!e.uri || !Wn.includes(e.name)) return e;
				let t = s.get(e.uri);
				if (!t) {
					let n = e.uri;
					t = `original:skin/${r.roleCharacterId}/${n.slice(9)}`, Rt().define(t, async () => {
						let e = Rt().payload(n);
						return Qn(e, `borrowed body texture ${n} was not delivered`), dr(Tn({
							width: e.width,
							height: e.height,
							data: await Ft(e)
						}, a.from, a.to), e.width, e.height, `${e.name} (skin)`);
					}), s.set(n, t);
				}
				return {
					...e,
					uri: t,
					textureKey: `${e.textureKey ?? ""}#skin/${r.roleCharacterId}`
				};
			})
		}
	})) : o;
	return {
		...i,
		materialSlots: c,
		packagePath: n.packagePath,
		part: {
			...i.part,
			costume3dId: n.costume3dId,
			characterId: n.characterId,
			unit: n.unit ?? null
		}
	};
}
function nr(e) {
	let t = e.nativeMeshes?.meshes ?? [], n = t.filter((e) => e.meshName === "Hair"), r = n.length ? n : t, i = new Set(r.flatMap((e) => e.submeshes.map((t) => `${e.meshName}|${t.materialKey}`))), a = (e.materialSlots ?? []).filter((e) => i.has(`${e.meshName}|${e.materialKey}`)), o = {};
	for (let e of Wn) {
		let t = a.flatMap((e) => e.rawMaterial.textureProperties).find((t) => t.name === e && t.uri)?.uri;
		t && (o[e] = t);
	}
	return {
		meshes: r,
		uris: o
	};
}
function rr(e, t, n) {
	let r = new Uint8Array(e * t);
	for (let i of n.meshes) for (let { indices: n } of i.submeshes) Ut(e, t, i.uv0, n, r);
	return r;
}
function ir(e, t, n, r) {
	if (!e) return null;
	let i = new Uint8Array(n * r);
	for (let a of e.submeshes) t.has(a.materialKey) && Ut(n, r, e.uv0, a.indices, i);
	return Sr(i, n, r);
}
function ar(e, t, r, i) {
	let a = t && pr(t);
	if (!a) return null;
	let o = mr(a), s = new Uint8Array(r * i), c = new Float32Array(s.length * 3), l = new n.Vector3(), u = Infinity, d = -Infinity;
	for (let t of e) {
		let e = Tr(t);
		if (!e) return null;
		for (let t = 0; t < e.length; t += 3) {
			l.fromArray(e, t), e[t] = l.dot(o.across);
			let n = e[t + 1] = l.dot(o.up);
			u = Math.min(u, n), d = Math.max(d, n);
		}
		for (let n of t.submeshes) Ln(r, i, t.uv0, n.indices, e, c, s);
	}
	return d > u ? {
		mask: s,
		across: (e) => c[e * 3],
		lengthAt: (e) => (d - c[e * 3 + 1]) / (d - u)
	} : null;
}
function or(e, t, n) {
	let r = ar(t.meshes, n, 128, 128);
	if (!r) return null;
	let i = new Uint8Array(16384 * 4), a = [/* @__PURE__ */ new Uint8Array(16384), /* @__PURE__ */ new Uint8Array(16384)], o = [/* @__PURE__ */ new Uint8Array(16384), /* @__PURE__ */ new Uint8Array(16384)];
	for (let t = 0; t < r.mask.length; t++) {
		if (!r.mask[t]) continue;
		let n = Math.floor((t % 128 + .5) * e.width / 128), s = (Math.floor((Math.floor(t / 128) + .5) * e.height / 128) * e.width + n) * 4;
		for (let n = 0; n < 3; n++) i[t * 4 + n] = e.data[s + n];
		let c = r.across(t), l = r.lengthAt(t);
		Math.abs(c) > .015 && l < .55 && (a[c < 0 ? 0 : 1][t] = 1), (l < .3 || l > .75) && (o[l < .3 ? 0 : 1][t] = 1);
	}
	let s = (e) => e.reduce((e, t) => e + t, 0) >= 100 ? Jt({
		width: 128,
		height: 128,
		data: i
	}, e) : null, [c, l] = a.map(s), [u, d] = o.map(s);
	return {
		left: c,
		right: l,
		root: u,
		tip: d
	};
}
function sr(e, t) {
	let r = t && pr(t), i = Tr(e);
	if (!r || !i || e.submeshes.length !== 1) return null;
	let { across: a } = mr(r), o = e.submeshes[0], s = new n.Vector3(), c = (e) => s.fromArray(i, o.indices[e] * 3).dot(a), l = [], u = [];
	for (let e = 0; e < o.indices.length; e += 3) (c(e) + c(e + 1) + c(e + 2) < 0 ? l : u).push(o.indices[e], o.indices[e + 1], o.indices[e + 2]);
	return !l.length || !u.length ? null : [l, u].map((e, t) => ({
		...o,
		indices: new Uint32Array(e),
		slotIndex: t,
		start: t ? l.length : 0,
		count: e.length,
		materialKey: t ? o.materialKey + "#right" : o.materialKey
	}));
}
function cr(e, t, n, r, i, a) {
	let { width: o, height: s } = n, c = ar(r, i, o, s);
	if (!c) return null;
	let l = new Uint8Array(o * s);
	a === 1 && l.fill(255);
	for (let e = 0; e < l.length; e++) {
		if (!c.mask[e]) continue;
		let t = a === void 0 ? (c.lengthAt(e) - .3) / .6 : .5 + c.across(e) / .004;
		l[e] = Math.round(255 * Math.min(1, Math.max(0, t)));
	}
	for (let e = 0; e < l.length; e++) {
		if (c.mask[e]) continue;
		let t = e % o;
		for (let n = -1; n <= 1; n++) for (let r = -1; r <= 1; r++) {
			let i = e + n * o + r;
			t + r >= 0 && t + r < o && c.mask[i] && (l[e] = l[i]);
		}
	}
	return on(e, t, l);
}
async function lr(e) {
	let t = Rt().payload(e);
	Qn(t, `borrowed hair texture ${e} was not delivered`);
	let { width: n, height: r, name: i } = t;
	return {
		width: n,
		height: r,
		name: i,
		data: await Ft(t)
	};
}
async function ur(e, t, n, r, i, a, o, s) {
	let c = await lr(e), { width: l, height: u } = c, d = rr(l, u, t), f = s && a?.root && a.tip ? cr(a.root, a.tip, c, t.meshes, r.donor.face) : null, p = o && a?.left && a.right ? o.map((e, n) => {
		let i = [{
			...t.meshes[0],
			submeshes: [e]
		}];
		return cr(a.left, a.right, c, i, r.donor.face, n) ?? (n ? a.right : a.left);
	}) : [f ?? Jt(i, rr(i.width, i.height, n))], m = ir(r.donor.face, r.donor.keys, l, u), h = ir(r.role.face, r.role.keys, i.width, i.height), g = m ? an(c, m) : null, _ = h ? an(i, h) : null;
	return sn(c, Zt(c, d), p, g && _ ? {
		from: g,
		to: _
	} : null).map((e) => dr(e, l, u, `${c.name} (recoloured)`));
}
function dr(e, t, r, i) {
	let a = new n.DataTexture(e, t, r, n.RGBAFormat, n.UnsignedByteType);
	return a.name = i, a.flipY = !1, a.generateMipmaps = !1, a.colorSpace = n.NoColorSpace, a.needsUpdate = !0, a;
}
function fr(e) {
	let t = (e.bonePaths ?? []).findIndex((e) => e === "Head" || e.endsWith("/Head")), r = e.boneInverseBindMatrices;
	return t < 0 || !r || r.length < (t + 1) * 16 ? null : new n.Matrix4().fromArray(Array.from({ length: 16 }, (e, n) => r[t * 16 + n]));
}
function pr(e) {
	let t = fr(e), r = e.positions;
	if (!t || !r || r.length < 3) return null;
	let i = [
		[],
		[],
		[]
	], a = new n.Vector3();
	for (let e = 0; e + 2 < r.length; e += 3) a.set(r[e], r[e + 1], r[e + 2]).applyMatrix4(t), i[0].push(a.x), i[1].push(a.y), i[2].push(a.z);
	return i.map((e) => (e.sort((e, t) => e - t), [e[Math.floor(e.length * .005)], e[Math.floor(e.length * .995)]]));
}
function mr(e) {
	let t = (t) => Math.abs(e[t][0] + e[t][1]) / (e[t][1] - e[t][0]), r = [
		0,
		1,
		2
	].reduce((e, n) => t(n) < t(e) ? n : e, 0), [i, a] = [
		0,
		1,
		2
	].filter((e) => e !== r), o = (t) => e[t][1] - e[t][0], s = o(i) >= o(a) ? i : a, c = s === i ? a : i, l = (t) => Math.abs(e[t][0]) > Math.abs(e[t][1]) ? -1 : 1, u = (e, t) => new n.Vector3().setComponent(e, t), d = l(s) < 0 ? e[s][0] : e[s][1];
	return {
		center: u(s, 1).multiplyScalar(d / 2),
		up: u(s, l(s)),
		across: u(r, 1),
		front: u(c, l(c))
	};
}
function hr(e, t, r = new n.Vector3()) {
	r.subVectors(t, e.center);
	let i = r.length(), a = Math.acos(Math.min(1, Math.max(-1, r.dot(e.up) / (i || 1)))), o = Math.atan2(r.dot(e.across), r.dot(e.front));
	return {
		row: a / Math.PI * Gn - .5,
		column: (o + Math.PI) / (2 * Math.PI) * Kn - .5,
		r: i
	};
}
function gr(e, t, r) {
	let i = new Float32Array(Gn * Kn).fill(NaN), a = fr(e), o = e.positions;
	if (!a || !o) return i;
	let s = new n.Vector3();
	for (let e = 0; e + 2 < o.length; e += 3) {
		if (r && !r[e / 3]) continue;
		s.set(o[e], o[e + 1], o[e + 2]).applyMatrix4(a);
		let { row: n, column: c, r: l } = hr(t, s), u = Math.min(Gn - 1, Math.max(0, Math.round(n))) * Kn + (Math.round(c) % Kn + Kn) % Kn;
		i[u] >= l || (i[u] = l);
	}
	return i;
}
function _r(e, t) {
	let n = new Float32Array(e.length), r = new Float32Array(e.length);
	for (let i = 0; i < n.length; i++) Number.isFinite(e[i]) && Number.isFinite(t[i]) && (n[i] = e[i] - t[i] + qn, r[i] = 1);
	let i = (e) => {
		let t = new Float32Array(e.length);
		for (let n = 0; n < Gn; n++) for (let r = 0; r < Kn; r++) {
			let i = 0;
			for (let t = -1; t <= 1; t++) {
				let a = Math.min(Gn - 1, Math.max(0, n + t));
				for (let t = -1; t <= 1; t++) i += e[a * Kn + (r + t + Kn) % Kn];
			}
			t[n * Kn + r] = i / 9;
		}
		return t;
	};
	for (let e = 0; e < 2; e++) n = i(n), r = i(r);
	return n.map((e, t) => Math.min(Jn[1], Math.max(Jn[0], e / (r[t] + .2) * 1.2)));
}
function vr(e, t, n) {
	let r = Math.floor(t), i = Math.floor(n), a = t - r, o = n - i, s = (t, n) => e[Math.min(Gn - 1, Math.max(0, t)) * Kn + (n % Kn + Kn) % Kn];
	return (s(r, i) * (1 - o) + s(r, i + 1) * o) * (1 - a) + (s(r + 1, i) * (1 - o) + s(r + 1, i + 1) * o) * a;
}
function yr(e, t, r, i = {}) {
	let a = fr(e), o = pr(r);
	if (!a || !e.positions || !o) return e;
	let s = mr(o), c = _r(gr(t, s, i.role), gr(r, s, i.donor)), l = a.clone().invert(), u = new Float32Array(e.positions.length), d = new n.Vector3(), f = new n.Vector3();
	for (let t = 0; t + 2 < u.length; t += 3) {
		d.set(e.positions[t], e.positions[t + 1], e.positions[t + 2]).applyMatrix4(a);
		let { row: n, column: r, r: i } = hr(s, d, f);
		i > 0 && d.addScaledVector(f, vr(c, n, r) / i), d.applyMatrix4(l), u[t] = d.x, u[t + 1] = d.y, u[t + 2] = d.z;
	}
	return {
		...e,
		positions: u
	};
}
var br = (e) => /^mtl_chr_\d+/.test(e.materialName ?? ""), xr = (e) => /^mtl_chr_eye_/i.test(e.materialName ?? "");
function Sr(e, t, n) {
	let r = new Int32Array(e.length).fill(-1), i = -1, a = 0, o = 0, s = [];
	for (let c = 0; c < e.length; c++) {
		if (!e[c] || r[c] !== -1) continue;
		let l = o++, u = 0;
		for (r[c] = l, s.push(c); s.length;) {
			let i = s.pop();
			u++;
			let a = i % t, o = (i - a) / t;
			for (let c of [
				a > 0 ? i - 1 : -1,
				a < t - 1 ? i + 1 : -1,
				o > 0 ? i - t : -1,
				o < n - 1 ? i + t : -1
			]) c >= 0 && e[c] && r[c] === -1 && (r[c] = l, s.push(c));
		}
		u > a && (a = u, i = l);
	}
	let c = new Uint8Array(e.length);
	for (let t = 0; t < e.length; t++) r[t] === i && (c[t] = 1);
	return c;
}
function Cr(e, t) {
	let n = e.submeshes.filter((e) => t.has(e.materialKey));
	if (n.length === 0) return null;
	let r = new Uint8Array(256 * 256);
	for (let t of n) Ut(256, 256, e.uv0, t.indices, r);
	let i = Sr(r, 256, 256), a = 256, o = -1, s = 256, c = -1;
	for (let e = 0; e < i.length; e++) {
		if (!i[e]) continue;
		let t = e % 256, n = (e - t) / 256;
		a = Math.min(a, t), o = Math.max(o, t), s = Math.min(s, n), c = Math.max(c, n);
	}
	if (o < 0) return null;
	let l = new Uint8Array(e.uv0.length / 2);
	for (let t of n) for (let n of Array.from(t.indices)) {
		let t = e.uv0[n * 2] * 256, r = e.uv0[n * 2 + 1] * 256;
		t >= a - 1 && t <= o + 2 && r >= s - 1 && r <= c + 2 && (l[n] = 1);
	}
	return l;
}
function wr(e, t, r, i) {
	let a = fr(e), o = Tr(e), s = Tr(t), c = pr(t);
	if (!a || !o || !s || !c) return e;
	let l = (e, t) => e.submeshes.filter((e) => t.has(e.materialKey)).flatMap((e) => Array.from(e.indices)), u = l(e, r), d = l(t, i);
	if (!u.length || !d.length) return e;
	let f = xn(o, {
		positions: o,
		triangles: u
	}, {
		positions: s,
		triangles: d
	}, mr(c)), p = a.clone().invert(), m = new Float32Array(f.length), h = new n.Vector3();
	for (let e = 0; e + 2 < m.length; e += 3) h.set(f[e], f[e + 1], f[e + 2]).applyMatrix4(p), m[e] = h.x, m[e + 1] = h.y, m[e + 2] = h.z;
	return {
		...e,
		positions: m
	};
}
function Tr(e) {
	let t = fr(e), r = e.positions;
	if (!t || !r) return null;
	let i = new Float32Array(r.length), a = new n.Vector3();
	for (let e = 0; e + 2 < r.length; e += 3) a.set(r[e], r[e + 1], r[e + 2]).applyMatrix4(t), i[e] = a.x, i[e + 1] = a.y, i[e + 2] = a.z;
	return i;
}
async function Er(e, t, r, i, a) {
	let { width: o, height: s, name: c, data: l } = e, u = t.data, d = pr(r), f = Tr(r);
	if (!d || !f || t.width !== o || t.height !== s) return dr(l, o, s, c);
	let p = mr(d), m = (e, t) => new n.Vector3(e[t * 3], e[t * 3 + 1], e[t * 3 + 2]).sub(p.center).dot(p.up), h = r.submeshes.filter((e) => a.eye.has(e.materialKey)).flatMap((e) => Array.from(e.indices));
	if (h.length === 0) return dr(l, o, s, c);
	let g = Math.max(...h.map((e) => m(f, e))), _ = new Float32Array(o * s * 3), v = new Uint8Array(o * s);
	for (let e of r.submeshes) a.skin.has(e.materialKey) && Ln(o, s, r.uv0, e.indices, f, _, v);
	let y = new Uint8Array(o * s), b = new Uint8Array(o * s), x = Sr(v, o, s), S = g, C = g, w = new n.Vector3();
	for (let e = 0; e < v.length; e++) {
		if (!x[e]) continue;
		w.set(_[e * 3], _[e * 3 + 1], _[e * 3 + 2]).sub(p.center);
		let t = w.dot(p.up), n = Math.abs(Math.atan2(w.dot(p.across), w.dot(p.front)));
		t >= g || n >= On ? (y[e] = 1, S = Math.max(S, t), C = Math.min(C, t)) : t < g - .01 && n < On - .2 && (b[e] = 1);
	}
	let T = C - .01, E = Vn(T, S + .03), D = new Float32Array(E * 720);
	for (let e of i) {
		let t = Tr(e);
		if (!t) continue;
		let n = zn(p, t, e.submeshes.flatMap((e) => Array.from(e.indices)), T, E);
		for (let e = 0; e < n.length; e++) n[e] > D[e] && (D[e] = n[e]);
	}
	let O = (e) => ({
		width: o,
		height: s,
		data: e
	});
	return dr(Bn({
		color: O(l),
		shadow: O(u),
		skin: In(O(l), b),
		frame: p,
		faceAt: _,
		region: y,
		hairMap: D,
		h0: T,
		rows: E
	}), o, s, `${c} (hair shadow)`);
}
async function Dr(e, t, n) {
	let r = Yn.get(t)?.get(n.packagePath);
	Qn(r, `no source for borrowed hair ${n.packagePath}`);
	let [i, a] = await Promise.all([e.build(r.source), e.build(r.palette)]), o = nr(i), s = nr(a), c = /* @__PURE__ */ new Map(), l = (e) => (e.nativeMeshes?.meshes ?? []).find((e) => e.meshName === "Face"), u = (e) => new Set((e.materialSlots ?? []).filter((e) => e.meshName === "Face" && br(e)).map((e) => e.materialKey)), d = {
		donor: {
			face: l(i),
			keys: u(i)
		},
		role: {
			face: l(a),
			keys: u(a)
		}
	}, f = await Promise.all(Wn.map(async (e) => {
		let t = o.uris[e], n = s.uris[e];
		if (!n) return null;
		let r = await lr(n);
		return {
			from: t,
			image: r,
			samples: or(r, s, d.role.face)
		};
	})), p = f[0]?.from ? f[0].samples : null, m = f.every((e) => !e || e.samples?.left && e.samples.right) && p?.left && p.right && Math.abs(p.left.main.L - p.right.main.L) > 24 && o.meshes.length === 1 && o.meshes[0].meshName === "Hair" ? sr(o.meshes[0], d.donor.face) : null, h = !m && !!p?.root && !!p.tip && Math.hypot(p.root.main.a - p.tip.main.a, p.root.main.b - p.tip.main.b) > 24;
	for (let e of f) {
		if (!e?.from) continue;
		let { from: t, image: r, samples: i } = e, a = `original:recolor/${n.packagePath}/${t.slice(9)}`, l = Rt();
		if (!l.has(a)) {
			let e = ur(t, o, s, d, r, i, m, h);
			l.define(a, async () => (await e)[0]), m && l.define(a + "#right", async () => (await e)[1]);
		}
		c.set(t, a);
	}
	let g = (e) => e === "Hair", _ = (e) => e === "Face", v = (i.materialSlots ?? []).filter((e) => !_(e.meshName)).map((e) => g(e.meshName) ? {
		...e,
		rawMaterial: {
			...e.rawMaterial,
			textureProperties: e.rawMaterial.textureProperties.map((e) => {
				let t = e.uri ? c.get(e.uri) : void 0;
				return t ? {
					...e,
					uri: t,
					textureKey: t
				} : e;
			})
		}
	} : e);
	if (m) {
		let e = v.find((e) => g(e.meshName) && e.materialKey === m[0].materialKey);
		Qn(e, "missing split hair material");
		let t = new Set(c.values());
		v.push({
			...e,
			slotIndex: 1,
			materialKey: m[1].materialKey,
			rawMaterial: {
				...e.rawMaterial,
				textureProperties: e.rawMaterial.textureProperties.map((e) => e.uri && t.has(e.uri) ? {
					...e,
					uri: e.uri + "#right",
					textureKey: e.textureKey + "#right"
				} : e)
			}
		});
	}
	let y = (a.materialSlots ?? []).filter((e) => _(e.meshName)), b = i.springBone?.prefabGraph?.transforms ?? [], x = new Map(b.filter((e) => e.transformPath).map((e) => [e.transformPath, e.pathId])), S = b.map((e) => e.transformPath).find((e) => e?.endsWith("/Head"));
	Qn(S, "the donor's hierarchy has no Head");
	let C = (e) => x.has(e) ? e : S, w = i.nativeMeshes?.meshes ?? [], T = (a.nativeMeshes?.meshes ?? []).filter((e) => _(e.meshName)).map((e) => {
		let t = e.rendererTransformPath ?? null;
		Qn(t && x.has(t), `the donor's hierarchy has no ${t ?? "renderer node"} for the role's ${e.meshName}`);
		let n = (e.bonePaths ?? []).map((e) => e === "" ? "" : C(e));
		return {
			...e,
			rendererTransformPathId: x.get(t),
			bonePaths: n,
			bonePathIds: n.map((e) => e === "" ? 0 : x.get(e)),
			rootBonePath: e.rootBonePath ? C(e.rootBonePath) : e.rootBonePath ?? null,
			rootBonePathId: e.rootBonePath ? x.get(C(e.rootBonePath)) : e.rootBonePathId ?? null
		};
	}), E = i.nativeMeshes ?? {}, D = w.find((e) => e.meshName === "Face"), O = new Set(y.filter(br).map((e) => e.materialKey)), k = new Set((i.materialSlots ?? []).filter((e) => e.meshName === "Face" && br(e)).map((e) => e.materialKey));
	for (let e = 0; e < T.length; e++) {
		let t = T[e];
		t.meshName === "Face" && D && (T[e] = {
			...t,
			...wr(t, D, O, k)
		});
	}
	let A = T.find((e) => e.meshName === "Face"), j = w.filter((e) => !_(e.meshName)).map((e) => A && D ? yr(e, A, D, {
		role: Cr(A, O),
		donor: Cr(D, k)
	}) : e);
	if (m) {
		let e = j.findIndex((e) => g(e.meshName));
		j[e] = {
			...j[e],
			submeshes: m
		};
	}
	let M = {
		color: s.uris._MainTex,
		shadow: s.uris._ShadowTex
	}, N = {
		skin: new Set(y.filter(br).map((e) => e.materialKey)),
		eye: new Set(y.filter(xr).map((e) => e.materialKey))
	}, P = null;
	if (M.color && M.shadow && A && N.skin.size && N.eye.size) {
		P = `original:hairshadow/${n.packagePath}/${M.color.slice(9)}`;
		let e = f[0].image, t = f[1].image;
		Rt().define(P, () => Er(e, t, A, j, N));
	}
	let F = y.map((e) => P ? {
		...e,
		rawMaterial: {
			...e.rawMaterial,
			textureProperties: e.rawMaterial.textureProperties.map((e) => e.uri === M.color ? {
				...e,
				uri: P,
				textureKey: P
			} : e)
		}
	} : e), ee = {
		...i.characterControllers ?? {},
		eye: a.characterControllers?.eye
	};
	return {
		...i,
		packagePath: n.packagePath,
		part: {
			...i.part,
			costume3dId: n.costume3dId,
			characterId: n.characterId,
			unit: n.unit ?? null
		},
		nativeMeshes: {
			...E,
			meshes: [...T, ...j]
		},
		materialSlots: [...F, ...v],
		characterControllers: ee
	};
}
//#endregion
//#region src/runtime/runtimePackageLoader.ts
async function Or(e, t) {
	let n = jr(t.roleId), r = await e.roleIndex(n.characterId, n.unit);
	if (r.registry.length === 0) throw Error(`The master rows have no parts for role ${t.roleId}.`);
	let i = {
		registry: r.registry,
		role: r.role,
		masterVersion: r.masterVersion,
		compatibility: r.compatibility,
		packages: /* @__PURE__ */ new Map(),
		contentId: e.id
	}, a = new vt({ loadPartRuntime: (t) => Ar(e, i, t) });
	return a.loadPartPackageSet(i), {
		combinedCharacter: t.deferDefaultSelection ? null : await a.setCustomSelection(kr(r.role)),
		partSet: i,
		wardrobe: a
	};
}
function kr(e) {
	return {
		characterId: e.characterId,
		unit: e.unit,
		bodyCostume3dId: e.bodyCostume3dId,
		headCostume3dId: e.headCostume3dId,
		headPackagePath: null,
		hairCostume3dId: e.hairCostume3dId,
		headOptionalCostume3dId: null
	};
}
async function Ar(e, t, n) {
	let r = t.packages.get(n.packagePath);
	if (r) return r;
	let i = Xn(n.packagePath) ? await Dr(e, t, n) : Zn(n.packagePath) ? await tr(e, t, n) : await e.build(n);
	return t.packages.set(n.packagePath, i), i;
}
function jr(e) {
	if (!e) throw Error("Runtime role id is required.");
	let [t, ...n] = e.split(":"), r = Number(t);
	if (!Number.isInteger(r) || r <= 0) throw Error(`Invalid runtime role id: ${e}`);
	return {
		characterId: r,
		unit: n.join(":") || null
	};
}
//#endregion
//#region src/engine/gl/sceneGraphVersion.js
var Mr = 0, Nr = a.prototype;
for (let e of [
	"add",
	"remove",
	"attach"
]) {
	let t = Nr[e];
	Nr[e] = function() {
		return Mr++, t.apply(this, arguments);
	};
}
function Pr() {
	return Mr;
}
//#endregion
//#region src/engine/utjSpringOrder.ts
function Fr(e, t) {
	let n = new Map(e.map((e) => [e, t(e)])), r = (t) => n.get(e[t]), i = (t, n) => {
		[e[t], e[n]] = [e[n], e[t]];
	}, a = (e, t) => {
		r(e) > r(t) && i(e, t);
	};
	function o(e, t, n) {
		for (; t * 2 + 1 < n;) {
			let a = t * 2 + 1;
			if (a + 1 < n && r(e + a) < r(e + a + 1) && a++, r(e + t) >= r(e + a)) return;
			i(e + t, e + a), t = a;
		}
	}
	function s(e, t, n) {
		for (; t > e;) {
			let c = t - e + 1;
			if (c <= 16) {
				for (let n = e + 1; n <= t; n++) for (let t = n; t > e && r(t - 1) > r(t); t--) i(t - 1, t);
				return;
			}
			if (!n) {
				for (let t = Math.floor(c / 2) - 1; t >= 0; t--) o(e, t, c);
				for (let t = c - 1; t > 0; t--) i(e, e + t), o(e, 0, t);
				return;
			}
			n--;
			let l = e + Math.floor((t - e) / 2);
			a(e, l), a(e, t), a(l, t);
			let u = r(l);
			i(l, t - 1);
			let d = e, f = t - 1;
			for (; d < f;) {
				for (; r(++d) < u;);
				for (; u < r(--f););
				if (d >= f) break;
				i(d, f);
			}
			i(d, t - 1), s(d + 1, t, n), t = d - 1;
		}
	}
	return s(0, e.length - 1, 2 * (Math.floor(Math.log2(e.length || 1)) + 1)), e;
}
//#endregion
//#region src/engine/utjSpringMath.ts
var V = Math.fround;
function H(e, t) {
	return e.set(V(e.x + t.x), V(e.y + t.y), V(e.z + t.z));
}
function U(e, t) {
	return e.set(V(e.x - t.x), V(e.y - t.y), V(e.z - t.z));
}
function W(e, t) {
	return e.set(V(e.x * t), V(e.y * t), V(e.z * t));
}
function Ir(e, t) {
	return e.set(V(e.x / t), V(e.y / t), V(e.z / t));
}
function G(e, t) {
	return V(V(V(e.x * t.x) + V(e.y * t.y)) + V(e.z * t.z));
}
function K(e) {
	return V(Math.sqrt(G(e, e)));
}
function Lr(e) {
	let t = K(e);
	return t > V(1e-5) ? Ir(e, t) : e.set(0, 0, 0);
}
function Rr(e, t) {
	return new o(V(V(V(V(e.w * t.x) + V(e.x * t.w)) + V(e.y * t.z)) - V(e.z * t.y)), V(V(V(V(e.w * t.y) + V(e.y * t.w)) + V(e.z * t.x)) - V(e.x * t.z)), V(V(V(V(e.w * t.z) + V(e.z * t.w)) + V(e.x * t.y)) - V(e.y * t.x)), V(V(V(V(e.w * t.w) - V(e.x * t.x)) - V(e.y * t.y)) - V(e.z * t.z)));
}
function zr(e, t) {
	let n = V(t.x), r = V(t.y), i = V(t.z), a = V(t.w), o = V(n * 2), s = V(r * 2), c = V(i * 2), l = V(n * o), u = V(r * s), d = V(i * c), f = V(n * s), p = V(n * c), m = V(r * c), h = V(a * o), g = V(a * s), _ = V(a * c), { x: v, y, z: b } = e;
	return e.set(V(V(V(V(1 - V(u + d)) * v) + V(V(f - _) * y)) + V(V(p + g) * b)), V(V(V(V(f + _) * v) + V(V(1 - V(l + d)) * y)) + V(V(m - h) * b)), V(V(V(V(p - g) * v) + V(V(m + h) * y)) + V(V(1 - V(l + u)) * b)));
}
function Br(e, t, n = !1) {
	let { x: r, y: i, z: a } = e, o = t.elements;
	return e.set(V(V(V(V(o[0] * r) + V(o[4] * i)) + V(o[8] * a)) + (n ? o[12] : 0)), V(V(V(V(o[1] * r) + V(o[5] * i)) + V(o[9] * a)) + (n ? o[13] : 0)), V(V(V(V(o[2] * r) + V(o[6] * i)) + V(o[10] * a)) + (n ? o[14] : 0)));
}
//#endregion
//#region src/engine/utjSpringBoneRuntime.ts
var q = Math.fround, Vr = /* @__PURE__ */ function(e) {
	return e[e.NoCollision = 0] = "NoCollision", e[e.HeadIsEmbedded = 1] = "HeadIsEmbedded", e[e.TailCollision = 2] = "TailCollision", e;
}({}), Hr = 1e-5, Ur = .001, Wr = new n.Vector3(1, 0, 0);
function Gr(e, t) {
	return {
		currTipPos: t.clone(),
		prevTipPos: t.clone(),
		hitNormal: new n.Vector3(0, 0, 0),
		cachedPosition: e.clone(),
		cachedMovement: new n.Vector3(0, 0, 0)
	};
}
function Kr(e) {
	let t = Rr(e.parentRotation, e.initialLocalRotation), n = zr(e.boneAxis.clone(), t);
	return H(e.headPosition.clone(), W(n, q(e.springLength)));
}
function qr(e, t) {
	let { currTipPos: n, prevTipPos: r } = e, i = n.clone(), a = H(H(W(U(Kr(t), n), q(t.stiffnessForce)), t.externalForce), t.springForce), o = q(t.deltaTime);
	H(n, H(W(a, q(q(o * o) * .5)), W(U(n.clone(), r), q(1 - q(t.dragForce))))), r.copy(i);
	let s = t.headPosition, c = U(n, s), l = K(c);
	l <= q(Ur) ? c.copy(t.lengthFallbackDirection ?? t.boneAxis) : W(c, q(1 / l)), H(W(n, q(t.springLength)), s);
}
function Jr(e, t) {
	let n = mi(t.clone());
	mi(e.cachedMovement.copy(n).sub(e.cachedPosition)), e.cachedPosition.copy(n);
}
function Yr(e, t, r, i, a, o = Wr) {
	let s = U(r.clone(), t), c = K(s);
	if (c <= q(Ur)) {
		s.copy(o), e.copy(H(W(s, i), t));
		return;
	}
	let l = n.MathUtils.clamp(c, i, a);
	e.copy(H(W(s, q(l / c)), t));
}
function Xr(e) {
	if (e.targets.length === 0) return;
	let t = q(e.deltaTime), r = q(q(q(e.springConstant) * t) * t), i = new n.Vector3();
	for (let t of e.targets) {
		let n = U(e.currTipPos.clone(), t.position), a = K(n), o = q(a - t.initialLength);
		W(n, q(1 / a)), U(i, W(n, q(r * o)));
	}
	H(e.currTipPos, i);
}
function Zr(e, t) {
	let n = 0, r = null, i = e.currTipPos.clone();
	for (let i of bi(t.colliders)) {
		if (i.enabled === !1) continue;
		let a = ei(i, t.headPosition, e.currTipPos, t.tailRadius, t.springLength);
		t.onColliderCheck?.(i, {
			status: a.status,
			beforeTailPosition: e.currTipPos.clone(),
			afterTailPosition: a.tailPosition.clone(),
			hitNormal: a.hitNormal.clone(),
			details: Qr(i, t.headPosition, e.currTipPos, a.tailPosition, t.tailRadius)
		}), a.status !== 0 && (e.currTipPos.copy(a.tailPosition), e.hitNormal.copy(a.hitNormal), r = a.hitNormal, n = a.status, t.onCollision?.(i, a));
	}
	return r && di(e, r, t.bounce, t.friction, i), n;
}
function Qr(e, t, n, r, i) {
	return e.kind === "sphere" ? {
		kind: e.kind,
		localHeadPosition: t.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailPositionBefore: n.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailPositionAfter: r.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailRadius: i,
		localSphereOrigin: e.localOffset.clone(),
		localSphereRadius: Math.abs(e.lossyScaleX) * e.radius
	} : e.kind === "capsuleLocal" ? {
		kind: e.kind,
		localHeadPosition: t.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailPositionBefore: n.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailPositionAfter: r.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailRadius: i,
		localCapsuleStart: e.localStart.clone(),
		localCapsuleEnd: e.localEnd.clone(),
		capsuleRadius: e.radius
	} : e.kind === "panel" ? {
		kind: e.kind,
		localHeadPosition: t.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailPositionBefore: n.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailPositionAfter: r.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailRadius: i,
		panelWidth: e.width,
		panelHeight: e.height
	} : {
		kind: e.kind,
		localHeadPosition: t.clone(),
		localTailPositionBefore: n.clone(),
		localTailPositionAfter: r.clone(),
		localTailRadius: i,
		localCapsuleStart: e.start.clone(),
		localCapsuleEnd: e.end.clone(),
		capsuleRadius: e.radius
	};
}
function $r(e, t) {
	let n = t.headPosition.clone();
	n.y = q(n.y - q(t.groundHeight));
	let r = e.currTipPos.clone();
	return r.y = q(r.y - q(t.groundHeight)), ni(n, K(U(e.currTipPos.clone(), t.headPosition)), r, t.tailRadius, 1) === 0 ? !1 : (r.y = q(r.y + q(t.groundHeight)), Yr(e.currTipPos, t.headPosition, r, q(t.springLength * .5), t.springLength, t.lengthFallbackDirection), e.prevTipPos.copy(e.currTipPos), e.hitNormal.set(0, 1, 0), !0);
}
function ei(e, t, n, r, i) {
	return e.kind === "sphere" ? ii(t, n, r, e) : e.kind === "capsule" ? ai(t, n, r, e.start, e.end, e.radius) : e.kind === "panel" ? ti(t, n, r, i, e) : oi(t, n, r, e);
}
function ti(e, t, r, i, a) {
	let o = Br(t.clone(), a.worldToLocalMatrix, !0), s = r;
	if (o.z >= s) return yi(t);
	let c = q(a.width * .5), l = q(a.height * .5);
	if (Math.abs(o.x) >= q(c + s) || Math.abs(o.y) >= q(l + s)) return yi(t);
	let u = Br(e.clone(), a.worldToLocalMatrix, !0), d = i, f = 0, p = o.clone();
	if (o.z > 0 || u.z > 0) if (Math.abs(o.y) <= l && Math.abs(o.x) <= c) {
		if (f = ni(u, d, p, s, 2), f === 0) return yi(t);
	} else if (Math.abs(o.y) > l) {
		let e = o.y >= 0 ? l : -l, t = Lr(new n.Vector3(0, q(o.y - e), o.z));
		H(p.set(o.x, e, 0), W(t, s)), f = 2;
	} else {
		let e = o.x >= 0 ? c : -c, t = Lr(new n.Vector3(q(o.x - e), 0, o.z));
		H(p.set(e, o.y, 0), W(t, s)), f = 2;
	}
	else Math.abs(u.y) <= l ? Math.abs(u.x) <= c ? (f = 1, p.set(u.x, u.y, s)) : (f = 2, p.set(o.x < 0 ? -c : c, o.y, o.z)) : (f = 2, p.set(o.x, o.y >= 0 ? l : -l, o.z));
	return {
		status: f,
		tailPosition: Br(p, a.localToWorldMatrix, !0),
		hitNormal: Lr(Br(new n.Vector3(0, 0, 1), a.localToWorldNormalMatrix))
	};
}
function ni(e, t, n, r, i) {
	if (Ci(n, i) >= r) return 0;
	let a = Ci(e, i), o = q(a + t);
	if (o <= r) return n.copy(e), wi(n, i, o), 1;
	let s = (i + 1) % 3, c = (i + 2) % 3, l = q(Ci(n, s) - Ci(e, s)), u = q(Ci(n, c) - Ci(e, c)), d = q(Math.sqrt(q(q(l * l) + q(u * u))));
	if (d > .001) {
		let o = q(a - r), f = q(q(Math.sqrt(q(q(t * t) - q(o * o)))) / d);
		wi(n, s, q(Ci(e, s) + q(l * f))), wi(n, c, q(Ci(e, c) + q(u * f))), wi(n, i, r);
	} else n.copy(e);
	return 2;
}
function ri(e, t, r, i, a, o = a, s = {}) {
	let c = q(r + a), l = U(t.clone(), i);
	if (G(l, l) >= q(c * c)) return yi(t);
	let u = U(e.clone(), i);
	if (G(u, u) <= q(o * o)) {
		let t = s.headEmbeddedFallback === !1 ? Ir(l.clone(), K(l)) : Si(l, s.headEmbeddedFallback instanceof n.Vector3 ? s.headEmbeddedFallback : e.clone().sub(i).lengthSq() <= Hr * Hr ? new n.Vector3(0, 1, 0) : e.clone().sub(i));
		return {
			status: 1,
			tailPosition: H(i.clone(), W(t.clone(), c)),
			hitNormal: t
		};
	}
	let d = li(e, K(U(t.clone(), e)), i, c);
	if (!d) return s.noIntersectionStatus === 2 ? {
		status: 2,
		tailPosition: t.clone(),
		hitNormal: Si(t.clone().sub(i), l)
	} : yi(t);
	let f = ui(d, t);
	return {
		status: 2,
		tailPosition: f,
		hitNormal: Si(f.clone().sub(i), l)
	};
}
function ii(e, t, r, i) {
	let a = Br(e.clone(), i.worldToLocalMatrix, !0), o = Br(t.clone(), i.worldToLocalMatrix, !0), s = i.localToWorldMatrix.elements, c = K(W(vi(new n.Vector3(q(s[0] * r), q(s[4] * r), q(s[8] * r))), r)), l = q(i.lossyScaleX * i.radius), u = ri(a, o, c, i.localOffset, l, l, {
		headEmbeddedFallback: !1,
		noIntersectionStatus: 2
	});
	return u.status === 0 ? yi(t) : {
		status: u.status,
		tailPosition: Br(u.tailPosition.clone(), i.localToWorldMatrix, !0),
		hitNormal: vi(Br(vi(U(u.tailPosition, i.localOffset)), i.localToWorldNormalMatrix))
	};
}
function ai(e, t, r, i, a, o) {
	let s = a.clone().sub(i), c = s.lengthSq();
	if (c <= Hr * Hr) return ri(e, t, r, i, o);
	let l = n.MathUtils.clamp(t.clone().sub(i).dot(s) / c, 0, 1), u = i.clone().addScaledVector(s, l), d = r + o, f = t.clone().sub(u);
	if (f.lengthSq() >= d * d) return yi(t);
	if (l <= Hr) return ri(e, t, r, i, o);
	if (l >= 1 - Hr) return ri(e, t, r, a, o);
	let p = Si(f, e.clone().sub(u)), m = n.MathUtils.clamp(e.clone().sub(i).dot(s) / c, 0, 1), h = i.clone().addScaledVector(s, m);
	return {
		status: e.distanceToSquared(h) <= o * o ? 1 : 2,
		tailPosition: u.addScaledVector(p, d),
		hitNormal: p
	};
}
function oi(e, t, n, r) {
	let i = si(Br(e.clone(), r.worldToLocalMatrix, !0), Br(t.clone(), r.worldToLocalMatrix, !0), n, r.localStart, r.localEnd, r.radius, r.lossyScaleX);
	if (i.status === 0) return yi(t);
	let a = Br(i.tailPosition, r.localToWorldMatrix, !0), o = vi(Br(i.hitNormal, r.localToWorldNormalMatrix));
	return {
		status: i.status,
		tailPosition: a,
		hitNormal: o
	};
}
function si(e, t, r, i, a, o, s = 1) {
	if (o <= 1e-4) return yi(t);
	let c = i.y <= a.y ? i : a, l = i.y <= a.y ? a : i, u = c.y, d = l.y;
	return t.y <= u || t.y >= d ? ri(e, t, r, t.y < d ? c : l, o, Math.abs(s) * o, {
		headEmbeddedFallback: new n.Vector3(0, 0, 0),
		noIntersectionStatus: 2
	}) : ci(e, t, r, o, s);
}
function ci(e, t, r, i, a = 1) {
	let o = q(i + r), s = q(q(t.x * t.x) + q(t.z * t.z));
	if (s > q(o * o)) return yi(t);
	let c = q(Math.sqrt(s)), l = c > q(Hr) ? q(t.x / c) : 0, u = c > q(Hr) ? q(t.z / c) : 0, d = new n.Vector3(q(o * l), t.y, q(o * u)), f = new n.Vector3(l, 0, u);
	return {
		status: q(q(e.x * e.x) + q(e.z * e.z)) <= q(a * q(i * q(a * i))) ? 1 : 2,
		tailPosition: d,
		hitNormal: f
	};
}
function li(e, t, n, r) {
	let i = U(n.clone(), e), a = G(i, i), o = q(Math.sqrt(a));
	if (!(o > 0)) return null;
	let s = W(i, q(1 / o)), c = q(t * t), l = q(c + q(a - q(r * r))), u = q(.5 / o), d = q(q(c * q(a * 4)) - q(l * l));
	return {
		origin: H(e.clone(), W(s.clone(), q(l * u))),
		upVector: s,
		radius: q(u * q(Math.sqrt(d)))
	};
}
function ui(e, t) {
	let n = G(U(t.clone(), e.origin), e.upVector), r = H(e.origin.clone(), W(e.upVector.clone(), n)), i = U(t.clone(), r);
	return H(e.origin.clone(), W(Ir(i, K(i)), e.radius));
}
function di(e, t, n, r, i = e.currTipPos) {
	let a = U(i.clone(), e.prevTipPos), o = H(a, W(t.clone(), q(G(a, t) * -2))), s = W(t.clone(), G(t, o)), c = U(o, s), l = H(W(s, q(n)), W(c, q(1 - q(r)))), u = G(l, l);
	if (u <= q(1e-4)) {
		e.prevTipPos.copy(e.currTipPos);
		return;
	}
	let d = K(U(e.currTipPos.clone(), e.prevTipPos));
	U(e.prevTipPos.copy(e.currTipPos), l);
	let f = q(Math.sqrt(u)), p = Math.max(q(f - d), 0);
	f > q(1e-5) && H(e.currTipPos, W(Ir(l, f), p));
}
function fi(e) {
	if (!e.limit.active) return !1;
	let { vector: t, basisUp: r, basisSide: i, basisForward: a, limit: o } = e, s = W(r.clone(), G(r, t)), c = U(t.clone(), s), l = K(c), u = G(i, W(c, q(1 / l))), d = q(q(Math.asin(n.MathUtils.clamp(u, -1, 1))) * q(180 / Math.PI)), f = q(e.deltaTime), p = q(d - q(q(q(d * q(e.springStrength)) * f) * f)), m = n.MathUtils.clamp(p, o.min, o.max), h = m < 0 ? o.min : o.max, g = q(m / h), _ = q(h * (Math.abs(h) > q(1e-4) && g >= 0 ? Math.min(g, 1) : 0)), v = q(_ * q(Math.PI / 180)), y = H(W(i.clone(), q(Math.sin(v))), W(a.clone(), q(Math.cos(v))));
	return t.copy(H(s, W(y, l))), _ !== p;
}
function pi(e, t, n, r, i) {
	let a = Rr(n, r), o = zr(U(t.clone(), e), a.invert());
	return Ir(o, K(o)), Rr(r, hi(i, o));
}
function mi(e) {
	return e.set(q(e.x), q(e.y), q(e.z));
}
function hi(e, t) {
	let r = Math.fround, i = _i(e.clone()), a = _i(t.clone()), o = G(i, a);
	if (i.lengthSq() === 0 || a.lengthSq() === 0 || o > .999999) return new n.Quaternion();
	let s = Array(9);
	if (o < -.999999) {
		let e = new n.Vector3(0, i.z, -i.y);
		G(e, e) < 1e-6 && e.set(-i.z, 0, i.x);
		let t = r(1 / r(Math.sqrt(G(e, e))));
		mi(e.multiplyScalar(t));
		let a = gi(e, i), o = i.toArray(), c = e.toArray(), l = a.toArray();
		for (let e = 0; e < 3; e++) for (let t = 0; t < 3; t++) s[e * 3 + t] = r(r(r(l[t] * l[e]) - r(o[t] * o[e])) - r(c[t] * c[e]));
	} else {
		let e = gi(i, a), t = r(r(1 - o) / G(e, e)), n = r(e.x * t), c = r(e.y * t), l = r(e.z * t), u = r(e.y * n), d = r(e.z * n), f = r(e.y * l);
		s[0] = r(o + r(e.x * n)), s[1] = r(e.z + u), s[2] = r(d - e.y), s[3] = r(u - e.z), s[4] = r(o + r(c * e.y)), s[5] = r(e.x + f), s[6] = r(e.y + d), s[7] = r(f - e.x), s[8] = r(o + r(e.z * l));
	}
	let c = [
		0,
		0,
		0,
		0
	], l = r(r(s[0] + s[4]) + s[8]);
	if (l > 0) {
		let e = r(Math.sqrt(r(l + 1))), t = r(.5 / e);
		c[3] = r(e * .5), c[0] = r(r(s[5] - s[7]) * t), c[1] = r(r(s[6] - s[2]) * t), c[2] = r(r(s[1] - s[3]) * t);
	} else {
		let e = +(s[4] > s[0]);
		s[8] > s[e * 4] && (e = 2);
		let t = (e + 1) % 3, n = (t + 1) % 3, i = r(Math.sqrt(r(r(r(s[e * 4] - s[t * 4]) - s[n * 4]) + 1))), a = r(.5 / i);
		c[e] = r(i * .5), c[3] = r(r(s[t * 3 + n] - s[n * 3 + t]) * a), c[t] = r(r(s[e * 3 + t] + s[t * 3 + e]) * a), c[n] = r(r(s[e * 3 + n] + s[n * 3 + e]) * a);
	}
	let u = r(Math.sqrt(r(r(r(r(c[0] * c[0]) + r(c[1] * c[1])) + r(c[2] * c[2])) + r(c[3] * c[3]))));
	return new n.Quaternion(r(c[0] / u), r(c[1] / u), r(c[2] / u), r(c[3] / u));
}
function gi(e, t) {
	let r = Math.fround;
	return new n.Vector3(r(r(e.y * t.z) - r(e.z * t.y)), r(r(e.z * t.x) - r(e.x * t.z)), r(r(e.x * t.y) - r(e.y * t.x)));
}
function _i(e) {
	let t = Math.fround;
	e.set(t(e.x), t(e.y), t(e.z));
	let n = t(Math.sqrt(G(e, e)));
	return n >= Math.fround(1e-5) ? e.set(t(e.x / n), t(e.y / n), t(e.z / n)) : e.set(0, 0, 0);
}
function vi(e) {
	return Ir(e, K(e));
}
function yi(e) {
	return {
		status: 0,
		tailPosition: e.clone(),
		hitNormal: new n.Vector3(0, 0, 0)
	};
}
function bi(e) {
	return [...e].sort((e, t) => xi(e) - xi(t));
}
function xi(e) {
	return e.kind === "capsule" || e.kind === "capsuleLocal" ? 0 : e.kind === "sphere" ? 1 : 2;
}
function Si(e, t) {
	return e.lengthSq() <= Hr * Hr && e.copy(t), e.lengthSq() <= Hr * Hr && e.copy(Wr), e.normalize();
}
function Ci(e, t) {
	return t === 0 ? e.x : t === 1 ? e.y : e.z;
}
function wi(e, t, n) {
	t === 0 ? e.x = n : t === 1 ? e.y = n : e.z = n;
}
//#endregion
//#region src/engine/unityCoordinateConversion.ts
var Ti = {
	right: new n.Vector3(1, 0, 0),
	left: new n.Vector3(-1, 0, 0),
	up: new n.Vector3(0, 1, 0),
	down: new n.Vector3(0, -1, 0),
	forward: new n.Vector3(0, 0, 1),
	back: new n.Vector3(0, 0, -1)
};
function Ei(e, t) {
	if (!e) return t.clone();
	let r = ia(e.x ?? e.X), i = ia(e.y ?? e.Y), a = ia(e.z ?? e.Z);
	return r === null || i === null || a === null ? t.clone() : new n.Vector3(r, i, a);
}
function Di(e) {
	if (!e) return new n.Quaternion();
	let t = ia(e.x ?? e.X), r = ia(e.y ?? e.Y), i = ia(e.z ?? e.Z), a = ia(e.w ?? e.W);
	return t === null || r === null || i === null || a === null ? new n.Quaternion() : Oi(new n.Quaternion(t, r, i, a));
}
function Oi(e) {
	let t = Math.fround, n = t(e.x), r = t(e.y), i = t(e.z), a = t(e.w), o = t(n * n), s = t(r * r), c = t(i * i), l = t(a * a), u = t(t(o + s) + t(c + l)), d = t(t(s + c) + t(l + o)), f = t(Math.sqrt(u)), p = t(Math.sqrt(d));
	return e.set(u > t(1e-30) ? t(n / f) : 0, d > t(1e-30) ? t(r / p) : 0, u > t(1e-30) ? t(i / f) : 0, d > t(1e-30) ? t(a / p) : 1);
}
function ki(e) {
	return new n.Vector3(-e.x, e.y, e.z);
}
function Ai(e) {
	return ki(e);
}
function ji(e) {
	return new n.Quaternion(e.x, -e.y, -e.z, e.w);
}
function Mi(e) {
	return Ai(Ti[e]);
}
var Ni = /* @__PURE__ */ new WeakMap();
function Pi(e) {
	let t = Pr(), n = Ni.get(e);
	if (n && n.version === t) return n;
	n = {
		version: t,
		nodes: [],
		split: 0,
		splitVersion: -1,
		positions: [],
		quaternions: [],
		scales: [],
		inverseScaleInputs: /* @__PURE__ */ new Float64Array(),
		inverseScales: /* @__PURE__ */ new Float64Array()
	};
	for (let t = e; t; t = t.parent) n.nodes.push(t), n.positions.push(t.position), n.quaternions.push(t.quaternion), n.scales.push(t.scale);
	n.inverseScaleInputs = new Float64Array(n.scales.length * 3).fill(NaN), n.inverseScales = new Float64Array(n.scales.length * 3);
	for (let e = 0; e < n.inverseScales.length; e++) n.inverseScales[e] = $i(NaN);
	return Ni.set(e, n), n;
}
var Fi = /* @__PURE__ */ new WeakSet(), Ii = 0, Li = 0, Ri = 0;
function zi(e) {
	for (let t of e) t.traverse((e) => {
		Fi.add(e);
	});
	Ii++;
}
function Bi() {
	Li = ++Ri;
}
function Vi() {
	Li = 0;
}
var Hi = /* @__PURE__ */ new WeakMap();
function Ui(e) {
	if (e.splitVersion !== Ii) {
		let t = 0;
		for (; t < e.nodes.length && Fi.has(e.nodes[t]);) t++;
		e.split = t, e.splitVersion = Ii;
	}
	return e.split;
}
function Wi(e, t) {
	let n = e.nodes[t], r = Hi.get(n);
	return r || (r = {
		pass: 0,
		rotation: 0,
		qx: 0,
		qy: 0,
		qz: 0,
		qw: 1,
		simple: !0,
		matrix: 0,
		m: /* @__PURE__ */ new Float64Array(12),
		inverse: 0,
		inv: /* @__PURE__ */ new Float64Array(12)
	}, Hi.set(n, r)), r;
}
function Gi(e, t) {
	let n = Wi(e, t);
	if (n.rotation === Li) return n;
	let r = Math.fround, { quaternions: i, scales: a } = e, o = 0, s = 0, c = 0, l = 1, u = !0;
	for (let e = t; e < i.length; e++) {
		let t = i[e], n = a[e], d = r(t.x), f = r(t.y), p = r(t.z), m = r(t.w), h = n.x < 0 ? -1 : 1, g = n.y < 0 ? -1 : 1, _ = n.z < 0 ? -1 : 1;
		(h < 0 || g < 0 || _ < 0) && (u = !1);
		let v = o * g * _, y = s * h * _, b = c * h * g, x = l;
		o = r(r(r(r(f * b) - r(p * y)) + r(m * v)) + r(d * x)), s = r(r(r(r(p * v) - r(d * b)) + r(m * y)) + r(f * x)), c = r(r(r(r(m * b) - r(f * v)) + r(p * x)) + r(d * y)), l = r(r(r(r(m * x) - r(d * v)) - r(p * b)) - r(f * y));
	}
	return n.qx = o, n.qy = s, n.qz = c, n.qw = l, n.simple = u, n.rotation = Li, n;
}
function Ki(e, t) {
	let n = Wi(e, t);
	if (n.matrix === Li) return n;
	let r = Math.fround, { positions: i, quaternions: a, scales: o } = e, s = 1, c = 0, l = 0, u = 0, d = 1, f = 0, p = 0, m = 0, h = 1;
	for (let e = t; e < o.length; e++) {
		let t = o[e], n = a[e], i = r(t.x), g = r(t.y), _ = r(t.z), v = r(n.x), y = r(n.y), b = r(n.z), x = r(n.w), S = r(v * 2), C = r(y * 2), w = r(b * 2), T = r(v * S), E = r(y * C), D = r(b * w), O = r(v * C), k = r(v * w), A = r(y * w), j = r(x * S), M = r(x * C), N = r(x * w), P = r(1 - r(E + D)), F = r(O - N), ee = r(k + M), te = r(O + N), ne = r(1 - r(T + D)), re = r(A - j), ie = r(k - M), ae = r(A + j), I = r(1 - r(T + E)), L = r(s * i), R = r(c * g), oe = r(l * _);
		s = r(r(r(P * L) + r(F * R)) + r(ee * oe)), c = r(r(r(te * L) + r(ne * R)) + r(re * oe)), l = r(r(r(ie * L) + r(ae * R)) + r(I * oe)), L = r(u * i), R = r(d * g), oe = r(f * _), u = r(r(r(P * L) + r(F * R)) + r(ee * oe)), d = r(r(r(te * L) + r(ne * R)) + r(re * oe)), f = r(r(r(ie * L) + r(ae * R)) + r(I * oe)), L = r(p * i), R = r(m * g), oe = r(h * _), p = r(r(r(P * L) + r(F * R)) + r(ee * oe)), m = r(r(r(te * L) + r(ne * R)) + r(re * oe)), h = r(r(r(ie * L) + r(ae * R)) + r(I * oe));
	}
	let g = Ji(i, a, o, t, i.length), _ = n.m;
	return _[0] = s, _[1] = u, _[2] = p, _[3] = g[0], _[4] = c, _[5] = d, _[6] = m, _[7] = g[1], _[8] = l, _[9] = f, _[10] = h, _[11] = g[2], n.matrix = Li, n;
}
var qi = [
	0,
	0,
	0
];
function Ji(e, t, n, r, i) {
	let a = Math.fround, o = a(e[r].x), s = a(e[r].y), c = a(e[r].z);
	for (let l = r + 1; l < i; l++) {
		let r = n[l], i = t[l], u = e[l], d = a(o * a(r.x)), f = a(s * a(r.y)), p = a(c * a(r.z)), m = a(i.x), h = a(i.y), g = a(i.z), _ = a(i.w), v = a(a(-2 * h * h) - a(2 * g * g)), y = a(a(-2 * g * _) - a(-2 * m * h)), b = a(a(2 * m * g) - a(-2 * h * _)), x = a(a(2 * h * m) - a(-2 * g * _)), S = a(a(-2 * g * g) - a(2 * m * m)), C = a(a(-2 * m * _) - a(-2 * h * g)), w = a(a(-2 * h * _) - a(-2 * g * m)), T = a(a(2 * g * h) - a(-2 * m * _)), E = a(a(-2 * m * m) - a(2 * h * h)), D = a(a(a(v * d) + d) + a(a(y * f) + a(b * p))), O = a(a(a(x * d) + f) + a(a(S * f) + a(C * p))), k = a(a(a(w * d) + p) + a(a(T * f) + a(E * p)));
		o = a(D + a(u.x)), s = a(O + a(u.y)), c = a(k + a(u.z));
	}
	return qi[0] = o, qi[1] = s, qi[2] = c, qi;
}
function Yi(e) {
	if (!Li) return null;
	let t = Pi(e);
	return Ui(t) === 0 ? Ki(t, 0).m : null;
}
function J(e, t) {
	let n = Math.fround;
	if (!e) return t.identity();
	let r = Pi(e), { quaternions: i, scales: a } = r;
	if (Li) {
		let e = Ui(r);
		if (e < i.length) {
			let o = Gi(r, e);
			if (o.simple) {
				let r = 0, s = 0, c = 0, l = 1;
				for (let t = 0; t < e; t++) {
					let e = i[t], o = a[t], u = n(e.x), d = n(e.y), f = n(e.z), p = n(e.w), m = o.x < 0 ? -1 : 1, h = o.y < 0 ? -1 : 1, g = o.z < 0 ? -1 : 1, _ = r * h * g, v = s * m * g, y = c * m * h, b = l;
					r = n(n(n(n(d * y) - n(f * v)) + n(p * _)) + n(u * b)), s = n(n(n(n(f * _) - n(u * y)) + n(p * v)) + n(d * b)), c = n(n(n(n(p * y) - n(d * _)) + n(f * b)) + n(u * v)), l = n(n(n(n(p * b) - n(u * _)) - n(f * y)) - n(d * v));
				}
				let u = o.qx, d = o.qy, f = o.qz, p = o.qw;
				return t.set(n(n(n(n(d * c) - n(f * s)) + n(p * r)) + n(u * l)), n(n(n(n(f * r) - n(u * c)) + n(p * s)) + n(d * l)), n(n(n(n(p * c) - n(d * r)) + n(f * l)) + n(u * s)), n(n(n(n(p * l) - n(u * r)) - n(f * c)) - n(d * s)));
			}
		}
	}
	let o = 0, s = 0, c = 0, l = 1;
	for (let e = 0; e < i.length; e++) {
		let t = i[e], r = a[e], u = n(t.x), d = n(t.y), f = n(t.z), p = n(t.w), m = r.x < 0 ? -1 : 1, h = r.y < 0 ? -1 : 1, g = r.z < 0 ? -1 : 1, _ = o * h * g, v = s * m * g, y = c * m * h, b = l;
		o = n(n(n(n(d * y) - n(f * v)) + n(p * _)) + n(u * b)), s = n(n(n(n(f * _) - n(u * y)) + n(p * v)) + n(d * b)), c = n(n(n(n(p * y) - n(d * _)) + n(f * b)) + n(u * v)), l = n(n(n(n(p * b) - n(u * _)) - n(f * y)) - n(d * v));
	}
	return t.set(o, s, c, l);
}
var Xi = new n.Quaternion();
function Zi(e, t) {
	let n = Math.fround, r = Pi(e), { positions: i, quaternions: a, scales: o } = r;
	if (Li) {
		let e = Ui(r);
		if (e < i.length) {
			let s = Ki(r, e).m;
			if (e === 0) return t.set(s[3], s[7], s[11]);
			let c = Ji(i, a, o, 0, e), l = c[0], u = c[1], d = c[2];
			return t.set(n(n(n(n(s[0] * l) + n(s[1] * u)) + n(s[2] * d)) + s[3]), n(n(n(n(s[4] * l) + n(s[5] * u)) + n(s[6] * d)) + s[7]), n(n(n(n(s[8] * l) + n(s[9] * u)) + n(s[10] * d)) + s[11]));
		}
	}
	let s = n(i[0].x), c = n(i[0].y), l = n(i[0].z);
	for (let e = 1; e < i.length; e++) {
		let t = o[e], r = a[e], u = i[e], d = n(s * n(t.x)), f = n(c * n(t.y)), p = n(l * n(t.z)), m = n(r.x), h = n(r.y), g = n(r.z), _ = n(r.w), v = n(n(-2 * h * h) - n(2 * g * g)), y = n(n(-2 * g * _) - n(-2 * m * h)), b = n(n(2 * m * g) - n(-2 * h * _)), x = n(n(2 * h * m) - n(-2 * g * _)), S = n(n(-2 * g * g) - n(2 * m * m)), C = n(n(-2 * m * _) - n(-2 * h * g)), w = n(n(-2 * h * _) - n(-2 * g * m)), T = n(n(2 * g * h) - n(-2 * m * _)), E = n(n(-2 * m * m) - n(2 * h * h)), D = n(n(n(v * d) + d) + n(n(y * f) + n(b * p))), O = n(n(n(x * d) + f) + n(n(S * f) + n(C * p))), k = n(n(n(w * d) + p) + n(n(T * f) + n(E * p)));
		s = n(D + n(u.x)), c = n(O + n(u.y)), l = n(k + n(u.z));
	}
	return t.set(s, c, l);
}
function Qi(e, t) {
	let n = Pi(e), { positions: r, quaternions: i, scales: a, inverseScaleInputs: o, inverseScales: s } = n, c = Math.fround;
	if (Li && Ui(n) === 0) {
		let e = Ki(n, 0), r = e.inv;
		if (e.inverse !== Li) {
			let t = e.m, n = t[0], i = t[1], a = t[2], o = t[4], s = t[5], c = t[6], l = t[8], u = t[9], d = t[10], f = s * d - c * u, p = a * u - i * d, m = i * c - a * s, h = c * l - o * d, g = n * d - a * l, _ = a * o - n * c, v = o * u - s * l, y = i * l - n * u, b = n * s - i * o, x = n * f + i * h + a * v, S = x === 0 ? 0 : 1 / x;
			r[0] = f * S, r[1] = p * S, r[2] = m * S, r[4] = h * S, r[5] = g * S, r[6] = _ * S, r[8] = v * S, r[9] = y * S, r[10] = b * S, r[3] = -(r[0] * t[3] + r[1] * t[7] + r[2] * t[11]), r[7] = -(r[4] * t[3] + r[5] * t[7] + r[6] * t[11]), r[11] = -(r[8] * t[3] + r[9] * t[7] + r[10] * t[11]), e.inverse = Li;
		}
		let i = c(t.x), a = c(t.y), o = c(t.z);
		return t.set(c(r[0] * i + r[1] * a + r[2] * o + r[3]), c(r[4] * i + r[5] * a + r[6] * o + r[7]), c(r[8] * i + r[9] * a + r[10] * o + r[11]));
	}
	t.set(c(t.x), c(t.y), c(t.z));
	for (let e = r.length - 1; e >= 0; e--) {
		let n = r[e], l = a[e], u = e * 3;
		t.set(c(t.x - c(n.x)), c(t.y - c(n.y)), c(t.z - c(n.z))), ea(t, i[e], !0), Object.is(o[u], l.x) || (s[u] = $i(o[u] = l.x)), Object.is(o[u + 1], l.y) || (s[u + 1] = $i(o[u + 1] = l.y)), Object.is(o[u + 2], l.z) || (s[u + 2] = $i(o[u + 2] = l.z)), t.set(c(t.x * s[u]), c(t.y * s[u + 1]), c(t.z * s[u + 2]));
	}
	return t;
}
function $i(e) {
	let t = Math.fround, n = t(e), r = Math.abs(n);
	if (r < t(1e-9)) return 0;
	if (!Number.isFinite(n)) return 1 / n;
	let i = 2 ** Math.floor(Math.log2(r)), a = Math.floor((r / i - 1) * 2048), o = t(Math.sign(n) * Math.round(8192 / (1 + (a + .5) / 2048)) / 8192 / i), s = t(o * t(2.000000476837158 - t(o * n)));
	return s = t(s * t(2 - t(s * n))), Number.isNaN(s) ? o : s;
}
function ea(e, t, n = !1) {
	let r = Math.fround, i = e.x, a = e.y, o = e.z, s = n ? -1 : 1, c = s * r(t.x), l = s * r(t.y), u = s * r(t.z), d = r(t.w), f = r(r(-2 * l * l) - r(2 * u * u)), p = r(r(-2 * u * d) - r(-2 * c * l)), m = r(r(2 * c * u) - r(-2 * l * d)), h = r(r(2 * l * c) - r(-2 * u * d)), g = r(r(-2 * u * u) - r(2 * c * c)), _ = r(r(-2 * c * d) - r(-2 * l * u)), v = r(r(-2 * l * d) - r(-2 * u * c)), y = r(r(2 * u * l) - r(-2 * c * d)), b = r(r(-2 * c * c) - r(2 * l * l));
	e.set(r(r(r(f * i) + i) + r(r(p * a) + r(m * o))), r(r(r(h * i) + a) + r(r(g * a) + r(_ * o))), r(r(r(v * i) + o) + r(r(y * a) + r(b * o))));
}
function ta(e, t) {
	return t.copy(na(t, J(e, Xi)));
}
function na(e, t) {
	let r = Math.fround, i = r(t.x * 2), a = r(t.y * 2), o = r(t.z * 2), s = r(t.x * i), c = r(t.y * a), l = r(t.z * o), u = r(t.x * a), d = r(t.x * o), f = r(t.y * o), p = r(t.w * i), m = r(t.w * a), h = r(t.w * o);
	return new n.Vector3(r((1 - (c + l)) * e.x + (u - h) * e.y + (d + m) * e.z), r((u + h) * e.x + (1 - (s + l)) * e.y + (f - p) * e.z), r((d - m) * e.x + (f + p) * e.y + (1 - (s + c)) * e.z));
}
function ra(e, t, r) {
	let i = Math.fround, a = i(n.MathUtils.clamp(r, 0, 1)), o = i(e.x), s = i(e.y), c = i(e.z), l = i(e.w), u = i(t.x), d = i(t.y), f = i(t.z), p = i(t.w);
	i(i(i(i(o * u) + i(s * d)) + i(c * f)) + i(l * p)) < 0 && (u = -u, d = -d, f = -f, p = -p);
	let m = i(o + i(i(u - o) * a)), h = i(s + i(i(d - s) * a)), g = i(c + i(i(f - c) * a)), _ = i(l + i(i(p - l) * a)), v = i(Math.sqrt(i(i(i(i(m * m) + i(h * h)) + i(g * g)) + i(_ * _))));
	return v > 0 ? new n.Quaternion(i(m / v), i(h / v), i(g / v), i(_ / v)) : new n.Quaternion();
}
function ia(e) {
	return typeof e == "number" && Number.isFinite(e) ? e : null;
}
//#endregion
//#region src/engine/unityPrefabSpringRuntimeAdapter.ts
var Y = Math.fround, aa = Y(2 * Math.PI), oa = 1401298464324817e-60, sa = Mi("right"), ca = class e {
	bones;
	managerBatches;
	missingNodes;
	skinnedBones;
	setupDiagnostics;
	externalForce = new n.Vector3(0, 0, 0);
	parentRotation = new n.Quaternion();
	boneRotation = new n.Quaternion();
	radiusVector = new n.Vector3();
	headPosition = new n.Vector3();
	localRotation = new n.Quaternion();
	colliderLocalToWorld = new n.Matrix4();
	colliderWorldToLocal = new n.Matrix4();
	frameColliderCache = /* @__PURE__ */ new Map();
	angleVector = new n.Vector3();
	debugAnimatedTip = new n.Vector3();
	providerForce = new n.Vector3();
	providerRotation = new n.Quaternion();
	providerWorldToLocal = new n.Matrix4();
	waveAxis = new n.Vector3();
	providerRight = new n.Vector3();
	providerUp = new n.Vector3();
	mainWindDirection = new n.Vector3();
	localBonePosition = new n.Vector3();
	windBonePosition = new n.Vector3();
	additionalDirection = new n.Vector3();
	traceFilters = [];
	traceMaxEvents = 240;
	traceSequence = 0;
	updateManagerPathId = null;
	timelineWind = null;
	lengthScale = 1;
	characterMeshesVisible = !0;
	traceEvents = [];
	automaticOrder;
	constructor(e, t, n, r, i, a) {
		if (this.bones = e, this.managerBatches = t, this.missingNodes = n, this.skinnedBones = r, this.setupDiagnostics = i, this.automaticOrder = t, a) {
			let e = t.findIndex((e) => e.part === "neck"), n = t.findIndex((e) => e.part === "hip");
			if (n >= 0 && e > n) {
				let r = t.slice();
				r.splice(n, 0, ...r.splice(e, 1)), this.automaticOrder = r;
			}
		}
		zi(e.map((e) => e.node));
	}
	static fromPjskRuntimeExtension(t, n, r = !1) {
		let i = ro(t);
		if (!i) return null;
		n.updateMatrixWorld(!0);
		let a = Oa(n), o = Ta(i), s = Pa(n), c = [], l = Ba(i), u = ha(i, a, c, l), d = Ia(i), f = La(i), p = Ra(i, u), m = Fa(i), h = _a(i), g = ga(i, l, h), _ = /* @__PURE__ */ new Map(), v = /* @__PURE__ */ new Map(), y = /* @__PURE__ */ new Map(), b = /* @__PURE__ */ new Map();
		r ? Da(n, o, b) : n.traverse((e) => b.set(e, b.size));
		let x = [...u.values()].sort((e, t) => (b.get(e.node) ?? 0) - (b.get(t.node) ?? 0)), S = new Map(x.map((e) => [e.source.pathId, e])), C = /* @__PURE__ */ new Map();
		for (let e of m.values()) C.set(e, Aa(a, e.nodePath, e.runtimePartIndex));
		let w = (i.managers ?? []).filter((e) => Va(e.nodePath ?? e.poseRoot, l)).map((e) => ({
			source: e,
			node: Aa(a, e.nodePath, e.runtimePartIndex),
			nodes: []
		})).sort((e, t) => (b.get(e.node) ?? 0) - (b.get(t.node) ?? 0));
		for (let e of w) {
			let t = e.source, n = da(a, t, y), s = e.node ? [...C].filter(([n, r]) => r ? Vo(r, e.node) : n.pathId !== void 0 && t.bonePathIds?.includes(n.pathId)).sort((e, t) => (b.get(e[1]) ?? Infinity) - (b.get(t[1]) ?? Infinity)).map(([e]) => e) : (t.bonePathIds ?? []).map((e) => m.get(e));
			for (let m of s) {
				if (!m || !Va(m.nodePath, l)) continue;
				let s = m.pathId;
				if (!ya(m, h)) {
					g.rejectedUnverifiedBoneSourceCount += 1;
					continue;
				}
				let y = C.get(m);
				if (!y) {
					c.push(m.nodePath ?? m.nodeName ?? `bone:${s}`);
					continue;
				}
				e.nodes.push(y), v.set(y, m);
				let b = xa(m, y, o, a), w = Aa(a, m.pivotNodePath, m.runtimePartIndex), T = ba(i, t, m, s === void 0 ? void 0 : d.get(s), s === void 0 ? void 0 : f.get(s), t.pathId === void 0 ? void 0 : p.get(t.pathId), u);
				if (r && m.directColliderPathIds) {
					let e = m.directColliderPathIds.flatMap((e) => {
						let t = S.get(e);
						return t ? [t] : [];
					}), t = ze(m.colliderFlag ?? 0).flatMap((e) => x.filter((t) => (t.source.shape?.capsule || t.source.shape?.sphere) && t.node.name.startsWith(e)));
					T.colliders = [...e, ...t];
				}
				let E = ua(t, m, y, b, w, Ha(a, m), n, T);
				E && _.set(y, E);
			}
		}
		let T = [..._.values()];
		T.sort((e, t) => Bo(e.node) - Bo(t.node));
		let E = w.map((e) => {
			let t = Fr([...new Set(e.nodes)].map((e) => _.get(e)), (e) => Bo(e.node)), n = e.source.nodeName ?? "", r = n === "Neck" ? "neck" : n === "Hip" ? "hip" : null;
			return {
				source: e.source,
				node: e.node,
				bones: t,
				animatedBones: new Set(t.filter((t) => eo(v.get(t.node), t.node, e.source))),
				gravity: ho(e.source.rawGravity),
				forceProviders: da(a, e.source, y),
				slowMotionScale: Q(e.source.slowMotionScale) ?? 1,
				isPaused: e.source.isPaused === !0,
				enabled: e.source.enabled !== !1,
				warmStart: !1,
				part: r,
				windPhases: {
					noise1: 0,
					noise2: 0,
					noise3: 0,
					wave: 0,
					spin: 0
				},
				timelineWindOwnsUpdate: !1
			};
		});
		return T.length > 0 ? new e(T, E, c, s, g, r) : null;
	}
	getControlledTrackNodeNames() {
		return new Set(this.bones.map((e) => e.node.name).filter(Boolean));
	}
	setTraceBoneFilters(e, t = 240) {
		this.traceFilters = e.map((e) => e.trim().toLowerCase()).filter(Boolean), this.traceMaxEvents = Math.max(1, Math.trunc(t) || 240), this.traceSequence = 0, this.traceEvents.length = 0;
	}
	getTraceSnapshot() {
		return {
			filters: [...this.traceFilters],
			eventCount: this.traceEvents.length,
			events: this.traceEvents.map((e) => ({
				...e,
				collisionChecks: e.collisionChecks.map((e) => ({ ...e }))
			}))
		};
	}
	getMvSpringState(e) {
		return this.managerBatches.map((t) => ({
			name: t.source.nodeName,
			path: t.source.nodePath,
			enabled: t.enabled,
			rate: t.source.simulationFrameRate ?? 60,
			slow: t.slowMotionScale,
			paused: t.isPaused,
			wind: this.timelineWind && t.part ? this.timelineWind.params : null,
			windPhase: { ...t.windPhases },
			bones: t.bones.map((r) => ({
				name: r.sourceBoneName ?? r.node.name,
				path: $(r.node, e),
				source: r.sourceBonePath,
				enabled: r.enabled,
				animated: t.animatedBones.has(r),
				length: r.springLength,
				stiffness: r.stiffnessForce,
				drag: r.dragForce,
				wind: r.windInfluence,
				axis: r.boneAxis.toArray(),
				springForce: r.springForce.toArray(),
				localPosition: r.node.position.toArray(),
				position: Zi(r.node, new n.Vector3()).toArray(),
				tip: r.state.currTipPos.toArray(),
				previous: r.state.prevTipPos.toArray(),
				head: r.state.cachedPosition.toArray(),
				rotation: r.node.quaternion.toArray(),
				rest: r.initialLocalRotation.toArray(),
				limitLengths: r.lengthLimitTargets.map((e) => e.initialLength),
				limitTargets: r.lengthLimitTargets.map((t) => $(t.node, e)),
				colliders: [...r.colliders].sort((e, t) => ko(e.source) - ko(t.source)).map((t) => $(t.node, e)),
				pivot: r.pivotNode && $(r.pivotNode, e)
			}))
		}));
	}
	managerAt(e) {
		let t = this.managerBatches.findIndex((t) => t.node === e);
		return t < 0 ? null : {
			index: t,
			enabled: this.managerBatches[t].source.enabled !== !1
		};
	}
	setTimelineControl(e) {
		this.timelineWind = e.wind;
		for (let [t, n] of this.managerBatches.entries()) {
			let r = e.active ?? e.managerEnabled?.[t] ?? n.source.enabled !== !1;
			if (n.warmStart = r && (n.warmStart || e.active === !0 && !n.enabled), n.enabled = r, n.slowMotionScale = To(n.part === "hip" ? e.hipSlowMotionScale ?? e.slowMotionScale : e.slowMotionScale, Q(n.source.slowMotionScale) ?? 1), n.isPaused = e.paused ?? n.source.isPaused === !0, !n.part) continue;
			let i = e.parts?.[n.part] ?? e;
			for (let e of n.bones) this.overrideTimelineForces(e, i), e.slowMotionScale = n.slowMotionScale, e.isPaused = n.isPaused;
		}
	}
	setLengthScale(e) {
		let t = Y(e / Math.max(this.lengthScale, oa));
		if (Math.abs(Y(1 - t)) >= Y(Math.max(Math.abs(t), 1) * Y(1e-6))) {
			this.lengthScale = e;
			for (let e of this.bones) {
				e.springLength = Y(e.springLength * t);
				let n = Kr({
					headPosition: Zi(e.node, this.headPosition),
					parentRotation: J(e.node.parent, this.parentRotation),
					initialLocalRotation: e.initialLocalRotation,
					boneAxis: e.boneAxis,
					springLength: e.springLength
				});
				e.state.currTipPos.copy(n), e.state.prevTipPos.copy(n);
				for (let n of e.lengthLimitTargets) n.initialLength = Y(n.initialLength * t);
			}
		}
	}
	overrideTimelineForces(e, t) {
		e.stiffnessForce = To(t.stiffnessForce, e.originalStiffnessForce), e.dragForce = To(t.dragForce, e.originalDragForce), e.windInfluence = To(t.windInfluence, e.originalWindInfluence);
	}
	clearTimelineControl() {
		this.setTimelineControl({});
	}
	update(e, t = !1, n = !0) {
		Bi();
		try {
			this.updatePass(e, t, n);
		} finally {
			Vi();
		}
	}
	updatePass(e, t, n) {
		this.characterMeshesVisible = n;
		let r = this.collectWindVolumeOneSelfProviders(), i = new Map(r.map((e) => [e.springManagerPathId, e.isActive]));
		for (let n of this.automaticOrder) {
			let r = Q(n.source.pathId), a = n.enabled && n.source.automaticUpdates !== !1, o = !n.timelineWindOwnsUpdate && (i.get(r) === !1 || n.source.isSumOfForcesOnBone !== !1);
			if (n.warmStart) {
				n.warmStart = !1;
				let r = Q(n.source.simulationFrameRate) ?? 60;
				for (let i = 0; i < r; i++) this.stepManager(n, e, t, o);
			}
			a && this.stepManager(n, e, t, o && i.get(r) !== !0);
		}
		for (let n of this.managerBatches) n.part && (this.timelineWind ? !t && !n.isPaused && (n.timelineWindOwnsUpdate = !0, this.stepTimelineWind(n, e, this.timelineWind)) : n.timelineWindOwnsUpdate = !1);
		if (!t) for (let t of r) t.isActive && !(this.timelineWind && this.managerBatches.some((e) => e.part && e.source.pathId === t.springManagerPathId)) && this.updateWindVolumeOneSelfLateUpdate(t, e);
	}
	stepManager(e, t, n, r) {
		if (this.updateManagerPathId = Q(e.source.pathId), n || e.isPaused) {
			for (let t of e.bones) t.enabled && (J(t.node.parent, this.parentRotation), Zi(t.node, this.headPosition), this.applyBoneRotation(t, this.getDynamicRatio(e, t)));
			return;
		}
		if (this.preUpdateColliders(e.bones), !r) return;
		let i = no(t, Q(e.source.simulationFrameRate) ?? 60, e.slowMotionScale);
		for (let n of e.bones) n.enabled && (this.computeExternalForce(n, t, e), this.updateBoneSpringAndRotation(n, i, this.externalForce, this.getDynamicRatio(e, n)));
	}
	getDynamicRatio(e, t) {
		return e.animatedBones.has(t) ? Q(e.source.dynamicRatio) ?? .5 : 1;
	}
	stepTimelineWind(e, t, n) {
		let r = Y(Y(t) * Y(e.slowMotionScale)), i = Y(r * Co(e.windPhases, n.params.periodRandomness, r));
		this.updateManagerPathId = Q(e.source.pathId), J(n.origin, this.providerRotation);
		for (let t of e.bones) {
			Zi(t.node, this.windBonePosition);
			let a = this.computeTimelineWind(n, e.windPhases, t, i, this.windBonePosition);
			t.node.name.endsWith("_01") && W(a, n.params.rootBoneInfluence), H(this.externalForce.copy(e.gravity), a), this.updateBoneSpringAndRotation(t, r, this.externalForce, this.getDynamicRatio(e, t), this.windBonePosition);
		}
	}
	computeTimelineWind(e, t, r, i, a) {
		let { params: o, origin: s } = e, c = Y(o.weight * o.strength);
		if (!(c > Y(1e-4)) || !(o.period > Y(.001))) return this.providerForce.set(0, 0, 0);
		if (t.wave = So(t.wave, i, o.period), zr(this.waveAxis.set(0, 1, 0), this.providerRotation), Math.abs(o.spinPeriod) > Y(.001)) {
			t.spin = So(t.spin, i, o.spinPeriod);
			let e = Y(Y(t.spin * aa) / o.spinPeriod);
			zr(this.providerRight.set(-1, 0, 0), this.providerRotation), W(this.waveAxis, Y(Math.sin(e))), H(this.waveAxis, W(this.providerRight, Y(Math.cos(e))));
		}
		Qi(s, this.localBonePosition.copy(a));
		let l = Y(aa / Math.max(o.peakDistance, Y(1e-4))), u = Y(-this.localBonePosition.x * l), d = Y(this.localBonePosition.z * l), f = Y(Y(Math.sin(u)) + Y(Math.cos(d))), p = Y(Math.sin(Y(Y(Y(t.wave * aa) / o.period) + f)));
		W(W(this.waveAxis, o.amplitude), p), zr(this.providerForce.set(0, 0, 1), this.providerRotation), Lr(H(this.providerForce, this.waveAxis)), W(this.providerForce, c);
		let m = Y(Y(o.additionalWindAngle * Y(Math.PI / 180)) * .5), h = new n.Quaternion(0, -Y(Math.sin(m)), 0, Y(Math.cos(m)));
		return Lr(zr(this.additionalDirection.set(0, 0, 1), h)), W(this.additionalDirection, Y(o.weight * o.additionalWindStrength)), W(H(this.providerForce, this.additionalDirection), r.windInfluence);
	}
	collectWindVolumeOneSelfProviders() {
		let e = /* @__PURE__ */ new Set();
		for (let t of this.managerBatches) for (let n of t.forceProviders) n.kind === "WindVolumeOneSelf" && e.add(n);
		return [...e];
	}
	updateWindVolumeOneSelfLateUpdate(e, t) {
		if (e.springManagerPathId === null) return;
		let n = e.simulationFrameRate > 0 ? 1 / e.simulationFrameRate : t, r = this.managerBatches.find((t) => t.source.pathId === e.springManagerPathId);
		if (!(!r || !r.enabled || r.source.automaticUpdates === !1 || r.isPaused)) {
			this.updateManagerPathId = e.springManagerPathId, this.preUpdateColliders(r.bones);
			for (let i of r.bones) i.enabled && (this.computeWindVolumeOneSelfForce(e, i, t), this.externalForce.copy(r.gravity).add(this.providerForce), this.updateBoneSpringAndRotation(i, n, this.externalForce, r.animatedBones.has(i) ? e.dynamicRatio : 1));
		}
	}
	computeExternalForce(e, t, n) {
		this.externalForce.copy(n.gravity);
		for (let r of n.forceProviders) H(this.externalForce, this.computeForceProvider(r, e, t));
		return this.externalForce;
	}
	computeForceProvider(e, t, n) {
		return e.kind === "ForceVolume" ? (e.node.updateMatrixWorld(!0), J(e.node, this.providerRotation), this.providerForce.set(0, 0, 1).applyQuaternion(this.providerRotation).multiplyScalar(e.strength)) : e.kind === "WindVolume" ? this.computeWindVolume(e, t) : this.computeWindVolumeOneSelfForce(e, t, n);
	}
	computeWindVolume(e, t) {
		let n = e.weight * e.strength;
		if (n <= oa || e.period <= .001) return this.providerForce.set(0, 0, 0);
		e.node.updateMatrixWorld(!0), J(e.node, this.providerRotation), t.node.getWorldPosition(this.localBonePosition).applyMatrix4(this.providerWorldToLocal.copy(e.node.matrixWorld).invert());
		let r = -this.localBonePosition.x, i = Math.sin(e.timeFactor + Math.sin(r * e.positionalMultiplier) + Math.cos(this.localBonePosition.z * e.positionalMultiplier));
		return this.providerForce.set(0, 0, 1).applyQuaternion(this.providerRotation).addScaledVector(e.offsetVector, i).normalize().multiplyScalar(n * t.windInfluence);
	}
	computeWindVolumeOneSelfForce(e, t, r) {
		let i = e.weight * e.strength;
		if (i <= oa || e.period <= oa) return this.providerForce.set(0, 0, 0);
		e.currentTime = wo(e.currentTime, r, e.period);
		let a = e.currentTime * Math.PI * 2 / e.period;
		if (e.node.updateMatrixWorld(!0), J(e.node, this.providerRotation), this.waveAxis.set(0, 1, 0).applyQuaternion(this.providerRotation), Math.abs(e.spinPeriod) > .001) {
			e.spinTime = wo(e.spinTime, r, e.spinPeriod);
			let t = e.spinTime * Math.PI * 2 / e.spinPeriod;
			this.providerRight.copy(sa).applyQuaternion(this.providerRotation), this.providerUp.set(0, 1, 0).applyQuaternion(this.providerRotation), this.waveAxis.copy(this.providerRight).multiplyScalar(Math.cos(t)).addScaledVector(this.providerUp, Math.sin(t));
		}
		let o = Math.max(e.peakDistance, oa);
		t.node.getWorldPosition(this.localBonePosition).applyMatrix4(this.providerWorldToLocal.copy(e.node.matrixWorld).invert());
		let s = Math.PI * 2 / o, c = -this.localBonePosition.x, l = Math.sin(a + Math.sin(s * c) + Math.cos(s * this.localBonePosition.z));
		return this.mainWindDirection.set(0, 0, 1).applyQuaternion(this.providerRotation).addScaledVector(this.waveAxis, e.amplitude * l).normalize(), this.additionalDirection.set(-Math.cos(n.MathUtils.degToRad(e.additionalWindAngle)), 0, -Math.sin(n.MathUtils.degToRad(e.additionalWindAngle))).normalize(), this.providerForce.copy(this.mainWindDirection).multiplyScalar(i).addScaledVector(this.additionalDirection, e.additionalWindStrength).multiplyScalar(t.windInfluence);
	}
	settleCurrentPose(e = 60, t = 1 / 60) {
		let n = Math.max(0, Math.floor(e));
		for (let e of this.managerBatches) for (let r = 0; r < n; r++) this.stepManager(e, t, !1, e.source.isSumOfForcesOnBone !== !1);
	}
	advanceTimelineWindPhases(e) {
		let t = this.timelineWind;
		for (let n of this.managerBatches) {
			if (!n.part) continue;
			if (!t) {
				n.timelineWindOwnsUpdate = !1;
				continue;
			}
			if (n.isPaused) continue;
			n.timelineWindOwnsUpdate = !0;
			let r = Y(Y(e) * Y(n.slowMotionScale)), i = Y(r * Co(n.windPhases, t.params.periodRandomness, r)), { params: a } = t;
			if (!(Y(a.weight * a.strength) > Y(1e-4)) || !(a.period > Y(.001))) continue;
			let o = Math.abs(a.spinPeriod) > Y(.001);
			for (let e = 0; e < n.bones.length; e++) n.windPhases.wave = So(n.windPhases.wave, i, a.period), o && (n.windPhases.spin = So(n.windPhases.spin, i, a.spinPeriod));
		}
	}
	cancelWarmStarts() {
		for (let e of this.managerBatches) e.warmStart = !1;
	}
	resetTimelineWind() {
		for (let e of this.managerBatches) e.windPhases = {
			noise1: 0,
			noise2: 0,
			noise3: 0,
			wave: 0,
			spin: 0
		}, e.timelineWindOwnsUpdate = !1;
	}
	resetPose() {
		for (let e of this.bones) e.node.quaternion.copy(e.initialLocalRotation), e.skinAnimationLocalRotation.copy(e.initialLocalRotation), e.node.scale.copy(e.initialLocalScale), e.node.updateMatrix(), e.node.updateMatrixWorld(!0);
	}
	resetStateToCurrentPose() {
		this.resetTimelineWind();
		for (let e of this.bones) J(e.node.parent, this.parentRotation), Zi(e.node, this.headPosition), e.skinAnimationLocalRotation.copy(e.node.quaternion), this.debugAnimatedTip.copy(Kr({
			headPosition: this.headPosition,
			parentRotation: this.parentRotation,
			initialLocalRotation: e.initialLocalRotation,
			boneAxis: e.boneAxis,
			springLength: e.springLength
		})), e.state.currTipPos.copy(this.debugAnimatedTip), e.state.prevTipPos.copy(this.debugAnimatedTip), e.state.cachedPosition.copy(this.headPosition), e.state.cachedMovement.set(0, 0, 0), e.state.hitNormal.set(0, 0, 0);
	}
	getSnapshot(e = !0, t = {}) {
		let r = /* @__PURE__ */ new Set(), i = [], a = [], o = 0, s = 0, c = 0, l = 0;
		for (let e of this.bones) {
			for (let t of e.colliders) r.add(t);
			J(e.node.parent, this.parentRotation), Zi(e.node, this.headPosition), this.debugAnimatedTip.copy(Kr({
				headPosition: this.headPosition,
				parentRotation: this.parentRotation,
				initialLocalRotation: e.initialLocalRotation,
				boneAxis: e.boneAxis,
				springLength: e.springLength
			}));
			let t = this.debugAnimatedTip.distanceTo(e.state.currTipPos), u = e.node.name.toLowerCase(), d = e.state.currTipPos.clone().sub(this.debugAnimatedTip), f = e.state.currTipPos.clone().sub(e.state.prevTipPos), p = this.skinnedBones.has(e.node);
			u.includes("sleeve") && (o = Math.max(o, t)), u.includes("skirt") && (s = Math.max(s, t)), p ? c += 1 : l += 1, i.push({
				name: e.node.name,
				path: $(e.node),
				springName: e.springName,
				sourceBoneName: e.sourceBoneName,
				sourceBonePath: e.sourceBonePath,
				sourceBonePathId: e.sourceBonePathId,
				resolvedIsSkinnedBone: p,
				pivotSourceName: e.pivotSourceName,
				pivotSourcePath: e.pivotSourcePath,
				pivotResolvedPath: e.pivotResolvedPath,
				tailBinding: fo(e.tailBinding),
				offset: t,
				colliderCount: e.colliders.length,
				lastCollisionStatus: e.lastCollisionStatus,
				lastCollisionColliderName: e.lastCollisionInfo?.name ?? null,
				lastCollisionColliderPath: e.lastCollisionInfo?.path ?? null,
				lastCollisionColliderKind: e.lastCollisionInfo?.kind ?? null,
				lastCollisionColliderSourcePathId: e.lastCollisionInfo?.sourcePathId ?? null,
				lastAngleLimitApplied: e.lastAngleLimitApplied,
				hasSpringForce: e.springForce.lengthSq() > 1e-8,
				forceProviderCount: e.forceProviders.length,
				stiffnessForce: e.stiffnessForce,
				managerDynamicRatio: e.dynamicRatio,
				dynamicRatio: $a(e),
				isAnimated: e.isAnimated,
				automaticUpdates: e.automaticUpdates,
				boneEnabled: e.enabled,
				bonePaused: e.isPaused,
				isSumOfForcesOnBone: e.isSumOfForcesOnBone,
				simulationFrameRate: e.simulationFrameRate,
				slowMotionScale: e.slowMotionScale,
				updateSkipReason: ao(e),
				animatedTipDelta: X(d),
				velocity: X(f),
				springForce: X(e.springForce),
				colliderBindings: e.colliderBindingDiagnostics.map(Ja)
			}), u.includes("skirt") && a.push({
				name: e.node.name,
				path: $(e.node),
				springName: e.springName,
				sourceBoneName: e.sourceBoneName,
				sourceBonePath: e.sourceBonePath,
				sourceBonePathId: e.sourceBonePathId,
				resolvedIsSkinnedBone: p,
				pivotSourceName: e.pivotSourceName,
				pivotSourcePath: e.pivotSourcePath,
				pivotResolvedPath: e.pivotResolvedPath,
				tailBinding: fo(e.tailBinding),
				offset: t,
				appliedRotationDegrees: n.MathUtils.radToDeg(e.skinAnimationLocalRotation.clone().normalize().angleTo(e.node.quaternion.clone().normalize())),
				colliderCount: e.colliders.length,
				lastCollisionStatus: e.lastCollisionStatus,
				lastCollisionColliderName: e.lastCollisionInfo?.name ?? null,
				lastCollisionColliderPath: e.lastCollisionInfo?.path ?? null,
				lastCollisionColliderKind: e.lastCollisionInfo?.kind ?? null,
				lastCollisionColliderSourcePathId: e.lastCollisionInfo?.sourcePathId ?? null,
				lastCollisionHitNormal: e.lastCollisionInfo ? X(e.lastCollisionInfo.hitNormal) : null,
				lastAngleLimitApplied: e.lastAngleLimitApplied,
				hasSpringForce: e.springForce.lengthSq() > 1e-8,
				forceProviderCount: e.forceProviders.length,
				stiffnessForce: e.stiffnessForce,
				dragForce: e.dragForce,
				managerDynamicRatio: e.dynamicRatio,
				dynamicRatio: $a(e),
				isAnimated: e.isAnimated,
				automaticUpdates: e.automaticUpdates,
				boneEnabled: e.enabled,
				bonePaused: e.isPaused,
				isSumOfForcesOnBone: e.isSumOfForcesOnBone,
				simulationFrameRate: e.simulationFrameRate,
				slowMotionScale: e.slowMotionScale,
				updateSkipReason: ao(e),
				animatedTipDelta: X(d),
				velocity: X(f),
				headMovement: X(e.state.cachedMovement),
				gravity: X(e.gravity),
				springForce: X(e.springForce),
				colliderBindings: e.colliderBindingDiagnostics.map(Ja)
			});
		}
		i.sort((e, t) => t.offset - e.offset), a.sort((e, t) => t.offset - e.offset);
		let u = io(i, t), d = la(this.bones, this.skinnedBones);
		return {
			runtimeMode: "unity-prefab",
			enabled: e,
			springCount: this.managerBatches.length,
			boneCount: this.bones.length,
			colliderCount: r.size,
			missingNodeCount: this.missingNodes.length,
			missingNodeSamples: this.missingNodes.slice(0, 96),
			setupDiagnostics: {
				...this.setupDiagnostics,
				activeRoots: [...this.setupDiagnostics.activeRoots]
			},
			maxSleeveOffset: o,
			maxSkirtOffset: s,
			topOffsets: i.slice(0, 8),
			debugOffsets: u,
			controlledPartCounts: d.counts,
			controlledHairSamples: d.hairSamples,
			skirtOffsets: a,
			bindingDiagnostics: this.bones.flatMap((e) => e.colliderBindingDiagnostics).map(Ja),
			skinnedBoneMatches: c,
			skinnedBoneMisses: l
		};
	}
	updateBoneSpringAndRotation(e, t, n, r, i) {
		J(e.node.parent, this.parentRotation), i ? this.headPosition.copy(i) : Zi(e.node, this.headPosition);
		let a = this.shouldTraceBone(e) ? this.createTraceEvent(e, t, n, r) : null;
		e.skinAnimationLocalRotation.copy(e.node.quaternion), a && (a.skinAnimationLocalRotation = so(e.skinAnimationLocalRotation)), Jr(e.state, this.headPosition), a && (a.stateAfterCache = co(e.state));
		let o = J(e.node, this.boneRotation);
		qr(e.state, {
			headPosition: this.headPosition,
			parentRotation: this.parentRotation,
			initialLocalRotation: e.initialLocalRotation,
			boneAxis: e.boneAxis,
			lengthFallbackDirection: na(e.boneAxis, o),
			springLength: e.springLength,
			stiffnessForce: e.stiffnessForce,
			dragForce: e.dragForce,
			springForce: e.springForce,
			externalForce: n,
			deltaTime: t
		}), a && (a.stateAfterUpdateSpring = co(e.state)), this.applyLengthLimits(e, t), a && (a.stateAfterLengthLimits = co(e.state));
		let s = K(na(this.radiusVector.set(Y(e.radius), 0, 0), o));
		a && (a.tailRadius = s);
		let c = e.collideWithGround ? $r(e.state, {
			headPosition: this.headPosition,
			springLength: e.springLength,
			tailRadius: s,
			groundHeight: e.groundHeight,
			lengthFallbackDirection: ta(e.node, e.boneAxis.clone()),
			bounce: e.bounce,
			friction: e.friction
		}) : !1;
		a && (a.groundHit = c, a.stateAfterGround = co(e.state)), e.lastCollisionInfo = null;
		let l = [], u = e.enableCollision ? this.buildWorldColliders(e.colliders) : [];
		e.lastCollisionStatus = !c && e.enableCollision ? Zr(e.state, {
			headPosition: this.headPosition,
			springLength: e.springLength,
			tailRadius: s,
			colliders: u,
			bounce: e.bounce,
			friction: e.friction,
			onColliderCheck: a ? (e, t) => {
				l.push(uo(e, t));
			} : void 0,
			onCollision: (t, n) => {
				e.lastCollisionInfo = {
					kind: t.kind,
					name: t.debugName ?? null,
					path: t.debugPath ?? null,
					sourcePathId: t.debugSourcePathId ?? null,
					hitNormal: n.hitNormal.clone()
				};
			}
		}) : 0, a && (a.collisionChecks = l, a.collisionStatus = e.lastCollisionStatus, a.stateAfterCollisions = co(e.state));
		let d = a ? lo(e) : void 0;
		e.lastAngleLimitApplied = e.enableAngleLimits ? this.applyAngleLimits(e, t, d) : !1, a && d && (a.angleLimit = d, a.stateAfterAngleLimits = co(e.state)), this.resetInvalidTipPosition(e), this.applyBoneRotation(e, r), a && (a.finalLocalRotation = so(e.node.quaternion), this.pushTraceEvent(a));
	}
	applyLengthLimits(e, t) {
		if (!e.enableLengthLimits || e.lengthLimitTargets.length === 0) return;
		let r = e.lengthLimitTargets.map((e) => ({
			position: Zi(e.node, new n.Vector3()),
			initialLength: e.initialLength
		}));
		Xr({
			currTipPos: e.state.currTipPos,
			springConstant: e.springConstant,
			deltaTime: t,
			targets: r
		});
	}
	applyAngleLimits(e, t, r) {
		let i = e.pivotNode;
		if (!i || !e.yAngleLimit && !e.zAngleLimit) return !1;
		this.angleVector.copy(e.state.currTipPos), U(this.angleVector, e.state.cachedPosition);
		let { x: a, y: o, z: s, w: c } = i === e.node.parent ? this.parentRotation : J(i, new n.Quaternion()), l = (e, t, r, i) => new n.Vector3(Y(Y(o * r) + Y(Y(Y(c * e) - Y(a * i)) - Y(s * t))), Y(Y(s * e) + Y(Y(Y(c * t) - Y(o * i)) - Y(a * r))), Y(Y(a * t) + Y(Y(Y(c * r) - Y(s * i)) - Y(o * e)))), u = l(Y(c + a), Y(o + s), Y(s - o), Y(c - a)), d = l(Y(a - o), Y(o + a), Y(s - c), Y(c + s)), f = l(Y(a + s), Y(o - c), Y(s - a), Y(c + o));
		r && (r.enabled = !0, r.hasPivot = !0, r.pivotName = i.name || null, r.pivotPath = $(i) || null, r.vectorBefore = X(this.angleVector), r.forward = X(u), r.back = X(d), r.down = X(f));
		let p = !1;
		if (e.yAngleLimit) {
			let n = fi({
				basisSide: f,
				basisUp: d,
				basisForward: u,
				springStrength: e.angularStiffness,
				deltaTime: t,
				limit: e.yAngleLimit,
				vector: this.angleVector
			});
			r && (r.yApplied = n, r.afterY = X(this.angleVector)), p = n || p;
		}
		if (e.zAngleLimit) {
			let n = fi({
				basisSide: d,
				basisUp: f,
				basisForward: u,
				springStrength: e.angularStiffness,
				deltaTime: t,
				limit: e.zAngleLimit,
				vector: this.angleVector
			});
			r && (r.zApplied = n, r.afterZ = X(this.angleVector)), p = n || p;
		}
		return H(e.state.currTipPos.copy(e.state.cachedPosition), this.angleVector), r && (r.vectorAfter = X(this.angleVector)), p;
	}
	applyBoneRotation(e, t = e.dynamicRatio) {
		this.resetInvalidTipPosition(e), this.localRotation.copy(pi(this.headPosition, e.state.currTipPos, this.parentRotation, e.initialLocalRotation, e.boneAxis));
		let n = Oi(ra(e.skinAnimationLocalRotation, this.localRotation, t)), r = e.node.quaternion;
		r._x = n.x, r._y = n.y, r._z = n.z, r._w = n.w;
	}
	resetInvalidTipPosition(e) {
		let { x: t, y: n, z: r } = e.state.currTipPos;
		!Number.isNaN(t) && !Number.isNaN(n) && !Number.isNaN(r) || (this.debugAnimatedTip.copy(Kr({
			headPosition: this.headPosition,
			parentRotation: this.parentRotation,
			initialLocalRotation: e.initialLocalRotation,
			boneAxis: e.boneAxis,
			springLength: e.springLength
		})), e.state.currTipPos.copy(this.debugAnimatedTip), e.state.prevTipPos.copy(this.debugAnimatedTip));
	}
	shouldTraceBone(e) {
		if (this.traceFilters.length === 0) return !1;
		let t = e.node.name.toLowerCase(), n = $(e.node).toLowerCase(), r = e.springName.toLowerCase();
		return this.traceFilters.some((e) => t.includes(e) || n.includes(e) || r.includes(e));
	}
	createTraceEvent(e, t, n, r) {
		return {
			sequence: this.traceSequence,
			springName: e.springName,
			boneName: e.node.name,
			bonePath: $(e.node),
			sourceBoneName: e.sourceBoneName,
			sourceBonePath: e.sourceBonePath,
			sourceBonePathId: e.sourceBonePathId,
			pivotSourceName: e.pivotSourceName,
			pivotSourcePath: e.pivotSourcePath,
			pivotResolvedPath: e.pivotResolvedPath,
			tailBinding: fo(e.tailBinding),
			managerPathId: e.managerPathId,
			updateManagerPathId: this.updateManagerPathId,
			deltaTime: t,
			dynamicRatio: r,
			automaticUpdates: e.automaticUpdates,
			enabled: e.enabled,
			enableCollision: e.enableCollision,
			enableAngleLimits: e.enableAngleLimits,
			enableLengthLimits: e.enableLengthLimits,
			colliderCount: e.colliders.length,
			forceProviderCount: e.forceProviders.length,
			headPosition: X(this.headPosition),
			parentRotation: so(this.parentRotation),
			initialLocalRotation: so(e.initialLocalRotation),
			skinAnimationLocalRotation: so(e.skinAnimationLocalRotation),
			boneAxis: X(e.boneAxis),
			boneAxisSource: e.boneAxisSource,
			springLength: e.springLength,
			radius: e.radius,
			tailRadius: 0,
			stiffnessForce: e.stiffnessForce,
			dragForce: e.dragForce,
			springForce: X(e.springForce),
			gravity: X(e.gravity),
			externalForce: X(n),
			stateBefore: co(e.state),
			stateAfterCache: co(e.state),
			animatedTip: X(Kr({
				headPosition: this.headPosition,
				parentRotation: this.parentRotation,
				initialLocalRotation: e.initialLocalRotation,
				boneAxis: e.boneAxis,
				springLength: e.springLength
			})),
			stateAfterUpdateSpring: co(e.state),
			stateAfterLengthLimits: co(e.state),
			groundHit: !1,
			stateAfterGround: co(e.state),
			collisionStatus: 0,
			collisionChecks: [],
			stateAfterCollisions: co(e.state),
			angleLimit: lo(e),
			stateAfterAngleLimits: co(e.state),
			finalLocalRotation: so(e.node.quaternion)
		};
	}
	pushTraceEvent(e) {
		for (this.traceSequence += 1, this.traceEvents.push({ ...e }); this.traceEvents.length > this.traceMaxEvents;) this.traceEvents.shift();
	}
	buildWorldColliders(e) {
		let t = [];
		for (let n of e) {
			let e = this.frameColliderCache.get(n) ?? this.createWorldCollider(n);
			e && t.push(e);
		}
		return t;
	}
	orderedColliderLists = /* @__PURE__ */ new WeakMap();
	preUpdateColliders(e = this.bones) {
		let t = this.orderedColliderLists.get(e);
		if (!t) {
			let n = /* @__PURE__ */ new Set();
			for (let t of e) for (let e of t.colliders) n.add(e);
			t = [...n].sort((e, t) => ko(e.source) - ko(t.source)), this.orderedColliderLists.set(e, t);
		}
		No++;
		for (let e of t) {
			let t = this.createWorldCollider(e);
			t && this.frameColliderCache.set(e, t);
		}
	}
	colliderRecords = /* @__PURE__ */ new WeakMap();
	colliderRecord(e) {
		let t = Pr(), r = this.colliderRecords.get(e);
		return r || (r = {
			localToWorld: new n.Matrix4(),
			worldToLocal: new n.Matrix4(),
			normal: new n.Matrix4(),
			rotation: new n.Quaternion(),
			graphVersion: -1,
			debugName: "",
			debugPath: ""
		}, this.colliderRecords.set(e, r)), r.graphVersion !== t && (r.graphVersion = t, r.debugName = e.source.nodeName ?? e.source.scriptName ?? e.node.name, r.debugPath = e.source.nodePath ?? $(e.node)), r;
	}
	createWorldCollider(e) {
		let t = e.source.shape, n = e.componentEnabled, r = e.linkedRenderer ? this.characterMeshesVisible && e.linkedRenderer.visible : e.source.linkedRendererEnabled !== !1, i = n && r;
		if (!t) return null;
		let a = this.colliderRecord(e), o = jo(e.node, this.colliderLocalToWorld), s = Mo(o, this.colliderWorldToLocal), c = zo(s), l = Ro(e.node);
		return t.sphere ? {
			kind: "sphere",
			enabled: n,
			debugName: a.debugName,
			debugPath: a.debugPath,
			debugSourcePathId: e.source.pathId,
			localOffset: ho(t.sphere.offset),
			radius: Math.max(0, t.sphere.radius ?? .01),
			localToWorldMatrix: a.localToWorld.copy(o),
			worldToLocalMatrix: a.worldToLocal.copy(s),
			worldToLocalRadiusScale: c,
			localToWorldNormalMatrix: a.normal.copy(s).transpose(),
			lossyScaleX: l
		} : t.capsule ? {
			kind: "capsuleLocal",
			enabled: i,
			debugName: a.debugName,
			debugPath: a.debugPath,
			debugSourcePathId: e.source.pathId,
			localStart: ho(t.capsule.offset),
			localEnd: ho(t.capsule.tail),
			radius: Math.max(0, t.capsule.radius ?? .01),
			localToWorldMatrix: a.localToWorld.copy(o),
			worldToLocalMatrix: a.worldToLocal.copy(s),
			worldToLocalRadiusScale: c,
			localToWorldNormalMatrix: a.normal.copy(s).transpose(),
			lossyScaleX: l
		} : t.panel ? {
			kind: "panel",
			enabled: i,
			debugName: a.debugName,
			debugPath: a.debugPath,
			debugSourcePathId: e.source.pathId,
			width: Math.max(0, t.panel.width ?? 0),
			height: Math.max(0, t.panel.height ?? 0),
			localToWorldMatrix: a.localToWorld.copy(o),
			worldToLocalMatrix: a.worldToLocal.copy(s),
			worldToLocalRadiusScale: c,
			worldToLocalLengthScale: c,
			localToWorldNormalMatrix: a.normal.makeRotationFromQuaternion(J(e.node, a.rotation))
		} : null;
	}
};
function la(e, t) {
	let n = /* @__PURE__ */ new Map(), r = [];
	for (let i of e) {
		let e = po(i.sourceBonePath), a = `${i.runtimePartIndex ?? "null"}|${i.runtimePartType ?? "null"}|${e ?? "null"}`, o = n.get(a);
		o || (o = {
			runtimePartIndex: i.runtimePartIndex,
			runtimePartType: i.runtimePartType,
			sourceRoot: e,
			count: 0,
			sampleNames: [],
			samplePaths: []
		}, n.set(a, o)), o.count += 1, o.sampleNames.length < 6 && (o.sampleNames.push(i.node.name), o.samplePaths.push($(i.node))), r.length < 12 && (i.runtimePartType === "hair" || i.node.name.toLowerCase().includes("hair") || (i.sourceBonePath ?? "").toLowerCase().includes("hair")) && r.push({
			name: i.node.name,
			path: $(i.node),
			sourceBonePath: i.sourceBonePath,
			runtimePartIndex: i.runtimePartIndex,
			runtimePartType: i.runtimePartType,
			resolvedIsSkinnedBone: t.has(i.node)
		});
	}
	return {
		counts: [...n.values()].sort((e, t) => (e.runtimePartIndex ?? -1) - (t.runtimePartIndex ?? -1) || String(e.runtimePartType ?? "").localeCompare(String(t.runtimePartType ?? "")) || String(e.sourceRoot ?? "").localeCompare(String(t.sourceRoot ?? ""))),
		hairSamples: r
	};
}
function ua(e, t, r, i, a, o, s, c) {
	let l = i.tailPosition, u = Zi(r, new n.Vector3()), d = l.clone().sub(u);
	d.set(Math.fround(d.x), Math.fround(d.y), Math.fround(d.z));
	let f = K(d), p = r.quaternion.clone(), m = go(r, l), h = n.MathUtils.clamp(Q(e.dynamicRatio) ?? .5, 0, 1), g = o.map((e) => ({
		node: e.node,
		initialLength: K(U(Zi(e.node, new n.Vector3()), l))
	})), _ = Y(t.rawStiffnessForce ?? .01), v = Y(t.rawDragForce ?? t.dragForce ?? .4), y = Y(t.rawWindInfluence ?? 1), b = Q(e.slowMotionScale) ?? 1, x = e.isPaused === !0;
	return {
		managerPathId: Q(e.pathId),
		runtimePartIndex: Q(t.runtimePartIndex) ?? Q(e.runtimePartIndex),
		runtimePartType: t.runtimePartType ?? e.runtimePartType ?? t.partKind ?? e.partKind ?? null,
		springName: `${e.partKind ?? t.partKind ?? "Part"}:${e.nodeName ?? e.pathId ?? "manager"}`,
		sourceBoneName: t.nodeName ?? null,
		sourceBonePath: t.nodePath ?? null,
		sourceBonePathId: Q(t.pathId),
		pivotSourceName: t.pivotNodeName ?? null,
		pivotSourcePath: t.pivotNodePath ?? null,
		pivotResolvedPath: a ? $(a) : null,
		tailBinding: i,
		automaticUpdates: e.automaticUpdates !== !1,
		enabled: t.enabled !== !1,
		enableLengthLimits: e.enableLengthLimits !== !1,
		enableAngleLimits: e.enableAngleLimits !== !1,
		enableCollision: e.enableCollision !== !1,
		collideWithGround: e.collideWithGround === !0,
		groundHeight: e.groundHeight ?? 0,
		isSumOfForcesOnBone: e.isSumOfForcesOnBone !== !1,
		isPaused: x,
		gravity: ho(e.rawGravity),
		forceProviders: s,
		node: r,
		state: Gr(u, l),
		initialLocalRotation: p,
		initialLocalScale: r.scale.clone(),
		skinAnimationLocalRotation: p.clone(),
		boneAxis: m.axis,
		boneAxisSource: m.source,
		springLength: f,
		dynamicRatio: h,
		isAnimated: eo(t, r, e),
		simulationFrameRate: Q(e.simulationFrameRate) ?? 60,
		slowMotionScale: b,
		bounce: Q(e.bounce) ?? 0,
		friction: Q(e.friction) ?? 1,
		radius: Math.max(0, t.hitRadius ?? .05),
		stiffnessForce: _,
		dragForce: v,
		windInfluence: y,
		originalStiffnessForce: _,
		originalDragForce: v,
		originalWindInfluence: y,
		springForce: ho(t.rawSpringForce),
		springConstant: t.rawSpringConstant ?? .5,
		lengthLimitTargets: g,
		angularStiffness: Y(t.rawAngularStiffness ?? 100),
		pivotNode: a,
		yAngleLimit: Qa(t.rawAngleLimits?.y),
		zAngleLimit: Qa(t.rawAngleLimits?.z),
		colliders: c.colliders,
		colliderBindingDiagnostics: c.diagnostics,
		lastCollisionStatus: 0,
		lastCollisionInfo: null,
		lastAngleLimitApplied: !1
	};
}
function da(e, t, n) {
	return (t.forceProviders ?? []).map((t) => {
		let r = fa(t), i = r ? n.get(r) : void 0;
		if (i) return i;
		let a = pa(e, t);
		return a && r && n.set(r, a), a;
	}).filter((e) => !!e);
}
function fa(e) {
	let t = typeof e.runtimePartIndex == "number" ? `${e.runtimePartIndex}:` : "";
	return typeof e.sourcePathId == "number" ? `${t}path:${e.sourcePathId}` : e.nodePath ? `${t}nodePath:${e.nodePath}` : null;
}
function pa(e, t) {
	let r = t.scriptName ?? "", i = r.endsWith("WindVolumeOneSelf"), a = r.endsWith("WindVolume") && !i, o = r.endsWith("ForceVolume") && !a;
	if (!o && !a && !i) return null;
	let s = Aa(e, t.nodePath, t.runtimePartIndex) ?? ma(e, t.nodeName), c = t.raw ?? {};
	if (!s || !yo(c, "m_Enabled", !0) || t.activeSelf === !1 || t.activeInHierarchy === !1) return null;
	let l = {
		sourcePathId: Q(t.sourcePathId),
		node: s,
		springManagerPathId: Q(t.springManagerPathId) ?? bo(c, "<SpringManager>k__BackingField") ?? bo(c, "_SpringManager_k__BackingField") ?? bo(c, "springManager")
	};
	return o ? {
		kind: "ForceVolume",
		...l,
		strength: Z(c, "strength", 0)
	} : a ? {
		kind: "WindVolume",
		...l,
		weight: Z(c, "weight", 0),
		strength: Z(c, "strength", 0),
		period: Z(c, "period", 0),
		positionalMultiplier: Z(c, "positionalMultiplier", 0),
		timeFactor: Z(c, "timeFactor", 0),
		offsetVector: vo(c, "offsetVector")
	} : {
		kind: "WindVolumeOneSelf",
		...l,
		isActive: yo(c, "isActive", !1),
		dynamicRatio: n.MathUtils.clamp(Z(c, "dynamicRatio", .5), 0, 1),
		simulationFrameRate: Math.max(0, Z(c, "simulationFrameRate", 60)),
		weight: Z(c, "weight", 0),
		strength: Z(c, "strength", 0),
		period: Z(c, "period", 0),
		currentTime: Z(c, "currentTime", 0),
		spinPeriod: Z(c, "spinPeriod", 0),
		spinTime: Z(c, "spinTime", 0),
		amplitude: Z(c, "amplitude", 0),
		peakDistance: Z(c, "peakDistance", 0),
		additionalWindAngle: Z(c, "additionalWindAngle", 0),
		additionalWindStrength: Z(c, "additionalWindStrength", 0)
	};
}
function ma(e, t) {
	if (!t) return null;
	let n = [...new Set(e.nodeByPath.values())].filter((e) => e.name === t);
	return n.length === 1 ? n[0] : null;
}
function ha(e, t, n, r) {
	let i = /* @__PURE__ */ new Map(), a = new Map((e.prefabGraphs ?? []).flatMap((e) => e.monoBehaviours ?? []).map((e) => [e.pathId, e]));
	for (let o of e.colliders ?? []) {
		if (typeof o.index != "number" || !Va(o.nodePath, r)) continue;
		let e = Aa(t, o.nodePath, o.runtimePartIndex);
		if (!e) {
			n.push(o.nodePath ?? o.nodeName ?? `collider:${o.index}`);
			continue;
		}
		let s = o.linkedRenderer, c = s?.path ? Aa(t, s.path, o.runtimePartIndex) : null, l = c?.getObjectByProperty("isMesh", !0) ?? c;
		i.set(o.index, {
			source: o,
			node: e,
			linkedRenderer: l,
			componentEnabled: a.get(o.pathId)?.enabled ?? o.enabled !== !1
		});
	}
	return i;
}
function ga(e, t, n) {
	return {
		managerCount: e.managers?.length ?? 0,
		boneSourceCount: e.bones?.length ?? 0,
		colliderSourceCount: e.colliders?.length ?? 0,
		bindingDecisionCount: e.bindingDecisions?.length ?? 0,
		managerColliderCacheCount: e.managerColliderCaches?.length ?? 0,
		officialSpringComponentCount: n.pathIds.size,
		rejectedUnverifiedBoneSourceCount: 0,
		activeRootCount: t.size,
		activeRoots: [...t].sort()
	};
}
function _a(e) {
	let t = /* @__PURE__ */ new Set(), n = /* @__PURE__ */ new Set(), r = !1;
	for (let i of e.prefabGraphs ?? []) {
		Array.isArray(i.monoBehaviours) && (r = !0);
		for (let e of i.monoBehaviours ?? []) va(e.scriptName) && (typeof e.pathId == "number" && t.add(e.pathId), e.transformPath && n.add(Ma(e.runtimePartIndex ?? -1, e.transformPath)));
	}
	return {
		hasComponentMetadata: r,
		pathIds: t,
		partPaths: n
	};
}
function va(e) {
	let t = e?.trim().toLowerCase();
	return t === "springbone" || t === "sekaispringbone";
}
function ya(e, t) {
	return !t.hasComponentMetadata || typeof e.pathId == "number" && t.pathIds.has(e.pathId) ? !0 : !!(e.nodePath && t.partPaths.has(Ma(e.runtimePartIndex ?? -1, e.nodePath)));
}
function ba(e, t, n, r, i, a, o) {
	if (!r && !i) return {
		colliders: [],
		diagnostics: a ? [qa(t, n, r, i, null, null, null, `no per-bone collider binding; manager cache not used as fallback; ${Za(a)}`, [])] : []
	};
	let s = i?.sourceKind ?? r?.sourceKind ?? "direct", c = Ua(i?.candidateRoots ?? r?.collidersByRoot, o);
	if (s === "colliderFlag" && c.size > 0) {
		let o = Ga(c, a), s = Ka(e, t, n, i, r, o), l = s.root ? o.get(s.root) ?? [] : [];
		return {
			colliders: l,
			diagnostics: [qa(t, n, r, i, c, i?.defaultRoot ?? r?.defaultRoot, s.root, `${s.reason}; manager cache constrained; ${Za(a)}`, l)]
		};
	}
	let l = Ya((i?.selectedColliderIndexes ?? r?.colliders ?? []).map((e) => o.get(e)).filter((e) => !!e), t, n);
	return {
		colliders: l,
		diagnostics: [qa(t, n, r, i, null, i?.defaultRoot ?? r?.defaultRoot, null, `${i?.selectedColliderIndexes ? "bindingDecision.selectedColliderIndexes" : r?.colliders ? "colliderBinding.colliders" : "no direct collider indexes"} / direct serialized collider references / pose root preference; ${Za(a)}`, l)]
	};
}
function xa(e, t, r, i) {
	t.updateMatrixWorld(!0);
	let a = Zi(t, new n.Vector3()), o = ta(t, Mi("right")), s = Math.fround, c = new n.Vector3(s(a.x - s(o.x * s(.1))), s(a.y - s(o.y * s(.1))), s(a.z - s(o.z * s(.1)))), l = e.nodePath ? ja(r, e.nodePath, e.runtimePartIndex) : void 0, u = l ? Ca(l, r, i, e.runtimePartIndex) : [], d = u.map((e) => e.source.name ?? e.node.name), f = u.map((e) => e.source.transformPath ?? $(e.node));
	if (u.length === 0) return {
		mode: "fallback",
		childCount: 0,
		childNames: d,
		childPaths: f,
		childSources: [],
		tailPosition: c
	};
	if (u.length === 1) return {
		mode: "singleChild",
		childCount: 1,
		childNames: d,
		childPaths: f,
		childSources: u.map((e) => e.source),
		tailPosition: Zi(u[0].node, new n.Vector3())
	};
	let p = new n.Vector3(), m = 0;
	for (let e of u) {
		let t = Zi(e.node, new n.Vector3());
		p.add(t), p.set(s(p.x), s(p.y), s(p.z));
		let r = t.clone().sub(a);
		r.set(s(r.x), s(r.y), s(r.z)), m = s(m + s(r.length()));
	}
	p.set(s(p.x / u.length), s(p.y / u.length), s(p.z / u.length)), m = s(m / u.length);
	let h = Sa(a, p, m);
	return {
		mode: "averageChildren",
		childCount: u.length,
		childNames: d,
		childPaths: f,
		childSources: u.map((e) => e.source),
		tailPosition: h
	};
}
function Sa(e, t, r) {
	let i = Math.fround, a = t.clone().sub(e);
	if (a.set(i(a.x), i(a.y), i(a.z)), a.lengthSq() <= 1e-5 * 1e-5) a.copy(sa);
	else {
		let e = i(a.length());
		a.set(i(a.x / e), i(a.y / e), i(a.z / e));
	}
	return new n.Vector3(i(e.x + i(a.x * i(r))), i(e.y + i(a.y * i(r))), i(e.z + i(a.z * i(r))));
}
function Ca(e, t, n, r) {
	let i = [];
	for (let a of e.childPathIds ?? []) {
		let e = t.transformByPathId.get(a);
		if (!e || !wa(e, t)) continue;
		let o = Aa(n, e.transformPath, r ?? e.runtimePartIndex);
		o && i.push({
			source: e,
			node: o
		});
	}
	return i;
}
function wa(e, t) {
	return typeof e.pathId == "number" && t.pivotTransformPathIds.has(e.pathId) ? !1 : !e.transformPath || !t.pivotTransformPaths.has(e.transformPath);
}
function Ta(e) {
	let t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Set(), a = /* @__PURE__ */ new Set();
	for (let i of e.prefabGraphs ?? []) for (let e of i.transforms ?? []) typeof e.pathId == "number" && t.set(e.pathId, e), e.transformPath && (n.set(e.transformPath, e), typeof e.runtimePartIndex == "number" && r.set(Ma(e.runtimePartIndex, e.transformPath), e));
	for (let t of e.prefabGraphs ?? []) for (let e of t.monoBehaviours ?? []) if (e.scriptName?.toLowerCase() === "springbonepivot" && e.transformPath) {
		a.add(e.transformPath);
		let t = n.get(e.transformPath);
		typeof t?.pathId == "number" && i.add(t.pathId);
	}
	return {
		transformByPathId: t,
		transformByPath: n,
		transformByPartPath: r,
		pivotTransformPathIds: i,
		pivotTransformPaths: a
	};
}
function Ea(e) {
	let t = /* @__PURE__ */ new Map();
	function n(r) {
		if (t.has(r)) return;
		let i = e.transformByPathId.get(r);
		if (i) {
			t.set(r, t.size);
			for (let e of i.childPathIds ?? []) n(e);
		}
	}
	for (let [t, r] of e.transformByPathId) e.transformByPathId.has(r.parentPathId ?? 0) || n(t);
	return t;
}
function Da(e, t, n) {
	let r = Ea(t), i = (e) => {
		let n = e.userData.pjskTransformPath, i = typeof n == "string" && ja(t, n, Na(e));
		return i && i.pathId !== void 0 ? r.get(i.pathId) ?? 0 : 0;
	}, a = (t, n) => +(n.name === "Chest" && t.name === "Neck" || n.name === "Head" && Na(t) === Na(n.parent?.parent ?? e));
	function o(e) {
		n.set(e, n.size);
		let t = [...e.children].sort((t, n) => a(t, e) - a(n, e) || i(t) - i(n));
		for (let e of t) o(e);
	}
	o(e);
}
function Oa(e) {
	let t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
	return e.traverse((i) => {
		let a = $(i, e);
		if (!a) return;
		t.set(a, i);
		let o = Do(i, e);
		o && o !== a && r.set(o, i);
		let s = Na(i), c = i.userData.pjskTransformPath;
		for (let e of typeof c == "string" && c.length > 0 ? [c] : []) typeof s == "number" && n.set(Ma(s, e), i), t.has(e) || t.set(e, i);
	}), {
		nodeByPath: t,
		nodeByPartPath: n,
		canonicalNodeByPath: r
	};
}
function ka(e, t) {
	return t ? e.nodeByPath.get(t) ?? e.canonicalNodeByPath.get(t) ?? null : null;
}
function Aa(e, t, n) {
	if (!t) return null;
	if (typeof n == "number") {
		let r = e.nodeByPartPath.get(Ma(n, t));
		if (r) return r;
	}
	return ka(e, t);
}
function ja(e, t, n) {
	return typeof n == "number" ? e.transformByPartPath.get(Ma(n, t)) ?? e.transformByPath.get(t) : e.transformByPath.get(t);
}
function Ma(e, t) {
	return `${e}:${t}`;
}
function Na(e) {
	let t = e.userData.pjskRuntimePartIndex;
	return typeof t == "number" ? t : void 0;
}
function Pa(e) {
	let t = /* @__PURE__ */ new Set();
	return e.traverse((e) => {
		let n = e;
		if (n.isSkinnedMesh) for (let e of n.skeleton.bones) t.add(e);
	}), t;
}
function Fa(e) {
	let t = /* @__PURE__ */ new Map();
	for (let n of e.bones ?? []) typeof n.pathId == "number" && t.set(n.pathId, n);
	return t;
}
function Ia(e) {
	let t = /* @__PURE__ */ new Map();
	for (let n of e.colliderBindings ?? []) typeof n.sourceSpringBonePathId == "number" && t.set(n.sourceSpringBonePathId, n);
	return t;
}
function La(e) {
	let t = /* @__PURE__ */ new Map();
	for (let n of e.bindingDecisions ?? []) typeof n.sourceSpringBonePathId == "number" && t.set(n.sourceSpringBonePathId, n);
	return t;
}
function Ra(e, t) {
	let n = /* @__PURE__ */ new Map();
	for (let r of e.managerColliderCaches ?? []) {
		if (typeof r.managerPathId != "number") continue;
		let e = /* @__PURE__ */ new Set();
		for (let n of [
			...r.sphereColliderIndexes ?? [],
			...r.capsuleColliderIndexes ?? [],
			...r.panelColliderIndexes ?? []
		]) {
			let i = typeof n == "number" ? t.get(n) : void 0;
			typeof n == "number" && i && za(r, i) && e.add(n);
		}
		n.set(r.managerPathId, {
			source: r,
			colliderIndexes: e
		});
	}
	return n;
}
function za(e, t) {
	let n = e.managerNodePath ?? "", r = t.source.nodePath ?? "", i = t.source.shape;
	return n.endsWith("/Position/PositionOffset/Hip") ? i?.sphere ? /\/(?:Left_Thigh|Right_Thigh)\/CL_/.test(r) || /\/Hip\/CL_HipSphereCollider$/.test(r) : !1 : !0;
}
function Ba(e) {
	return new Set((e.activeRootProfile?.activeRoots ?? []).map((e) => mo(e)).filter((e) => !!e));
}
function Va(e, t) {
	if (t.size === 0) return !0;
	let n = mo(po(e));
	return n !== null && t.has(n);
}
function Ha(e, t) {
	let n = [];
	for (let r of t.lengthLimitTargets ?? []) {
		let i = Aa(e, r.nodePath ?? r.path, r.runtimePartIndex ?? t.runtimePartIndex);
		i && n.push({
			node: i,
			initialLength: 0
		});
	}
	return n;
}
function Ua(e, t) {
	let n = /* @__PURE__ */ new Map();
	for (let [r, i] of Object.entries(e ?? {})) {
		let e = i.map((e) => t.get(e)).filter((e) => !!e);
		e.length > 0 && n.set(r, e);
	}
	return n;
}
function Wa(e, t) {
	return !t || t.colliderIndexes.size === 0 ? e : e.filter((e) => typeof e.source.index == "number" && t.colliderIndexes.has(e.source.index));
}
function Ga(e, t) {
	let n = /* @__PURE__ */ new Map();
	for (let [r, i] of e.entries()) {
		let e = Wa(i, t);
		e.length > 0 && n.set(r, e);
	}
	return n;
}
function Ka(e, t, n, r, i, a) {
	if (a.size === 1) return {
		root: a.keys().next().value,
		reason: "single manager-cache root"
	};
	let o = mo(po(n.nodePath));
	if (o && a.has(o)) return {
		root: o,
		reason: "joint root matched candidate root"
	};
	if (t.partKind === "Head" || o === "face") {
		let t = mo(e.rootSelectionProfile?.defaultBodyRoot ?? e.activeRootProfile?.defaultBodyRoot);
		if (t && a.has(t)) return {
			root: t,
			reason: "head/face uses runtime defaultBodyRoot"
		};
		if (a.has("body")) return {
			root: "body",
			reason: "head/face body fallback"
		};
	}
	let s = mo(r?.defaultRoot);
	if (s && a.has(s)) return {
		root: s,
		reason: "bindingDecision.defaultRoot"
	};
	for (let t of e.activeRootProfile?.activeRoots ?? []) {
		let e = mo(t);
		if (e && a.has(e)) return {
			root: e,
			reason: "activeRootProfile active root"
		};
	}
	let c = mo(i?.defaultRoot);
	return c && a.has(c) ? {
		root: c,
		reason: "binding.defaultRoot"
	} : {
		root: null,
		reason: c ? `binding.defaultRoot ${c} not available after manager cache` : "no matching root"
	};
}
function qa(e, t, n, r, i, a, o, s, c) {
	return {
		sourceKind: r?.sourceKind ?? n?.sourceKind ?? "direct",
		colliderFlag: r?.colliderFlag ?? n?.colliderFlag ?? null,
		colliderGroupIndex: null,
		springName: `${e.partKind ?? t.partKind ?? "Part"}:${e.nodeName ?? e.pathId ?? "manager"}`,
		boneName: t.nodeName ?? null,
		bonePath: t.nodePath ?? null,
		sourceSpringBonePathId: Q(t.pathId),
		candidateRoots: i ? [...i.entries()].map(([e, t]) => ({
			root: e,
			colliderCount: t.length,
			colliderSourcePathIds: t.map((e) => e.source.pathId).filter((e) => typeof e == "number")
		})) : [],
		defaultRoot: mo(a),
		selectedRoot: o,
		selectedColliderCount: c.length,
		selectedColliderSourcePathIds: c.map((e) => e.source.pathId).filter((e) => typeof e == "number"),
		selectionReason: s
	};
}
function Ja(e) {
	return {
		...e,
		candidateRoots: e.candidateRoots.map((e) => ({
			...e,
			colliderSourcePathIds: [...e.colliderSourcePathIds]
		})),
		selectedColliderSourcePathIds: [...e.selectedColliderSourcePathIds]
	};
}
function Ya(e, t, n) {
	let r = Xa(t, n);
	if (!r) return e;
	let i = /* @__PURE__ */ new Map();
	for (let t of e) {
		let e = t.source.nodeName ?? t.source.scriptName ?? "", n = i.get(e);
		n ? n.push(t) : i.set(e, [t]);
	}
	return e.filter((e) => {
		let t = e.source.nodeName ?? e.source.scriptName ?? "", n = i.get(t);
		return !n || n.length <= 1 || !n.some((e) => e.source.nodePath?.startsWith(r)) || e.source.nodePath?.startsWith(r);
	});
}
function Xa(e, t) {
	return t.nodePath?.startsWith("sit_body/") ? "sit_body/" : t.nodePath?.startsWith("body/") || e.partKind === "Head" || t.nodePath?.startsWith("face/") ? "body/" : null;
}
function Za(e) {
	return e ? `${e.source.managerNodeName ?? "manager"} manager cache (${e.source.sphereColliderIndexes?.length ?? 0} sphere, ${e.source.capsuleColliderIndexes?.length ?? 0} capsule, ${e.source.panelColliderIndexes?.length ?? 0} panel)` : "no manager cache available";
}
function Qa(e) {
	return e?.active ? {
		active: !0,
		min: e.min ?? 0,
		max: e.max ?? 0
	} : null;
}
function $a(e) {
	return e.isAnimated ? e.dynamicRatio : 1;
}
function eo(e, t, n) {
	let r = to(n.animatedBoneNames);
	return r.size === 0 ? !1 : r.has(t.name) || typeof e.nodeName == "string" && r.has(e.nodeName);
}
function to(e) {
	return Array.isArray(e) ? new Set(e.filter((e) => typeof e == "string")) : /* @__PURE__ */ new Set();
}
function no(e, t, n) {
	let r = Y(t > 0 ? 1 / t : e);
	return n === 1 ? r : Y(r * Y(n));
}
function ro(e) {
	let t = Eo(Eo(Eo(e)?.pjskSpringBone)?.runtimeUnitySetup), n = t?.version;
	return n === "0414" || n === 414 ? t : null;
}
function X(e) {
	return {
		x: e.x,
		y: e.y,
		z: e.z,
		length: e.length()
	};
}
function io(e, t) {
	if (t.springDebugAllOffsets) return e;
	let n = (t.springDebugBones ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean);
	return n.length === 0 ? [] : e.filter((e) => {
		let t = [
			e.name,
			e.path,
			e.springName,
			e.sourceBoneName,
			e.sourceBonePath,
			e.pivotSourceName,
			e.pivotSourcePath,
			e.pivotResolvedPath
		].filter((e) => typeof e == "string").join("\n").toLowerCase();
		return n.some((e) => t.includes(e));
	});
}
function ao(e) {
	return e.automaticUpdates ? e.enabled ? e.isPaused ? "isPaused=true" : e.isSumOfForcesOnBone ? null : "isSumOfForcesOnBone=false" : "enabled=false" : "automaticUpdates=false";
}
function oo(e) {
	return e ? X(e) : null;
}
function so(e) {
	return {
		x: e.x,
		y: e.y,
		z: e.z,
		w: e.w
	};
}
function co(e) {
	return {
		currTipPos: X(e.currTipPos),
		prevTipPos: X(e.prevTipPos),
		hitNormal: X(e.hitNormal),
		cachedPosition: X(e.cachedPosition),
		cachedMovement: X(e.cachedMovement)
	};
}
function lo(e) {
	return {
		enabled: e.enableAngleLimits,
		hasPivot: !!e.pivotNode,
		pivotName: e.pivotNode?.name || null,
		pivotPath: e.pivotNode && $(e.pivotNode) || null,
		vectorBefore: null,
		forward: null,
		back: null,
		down: null,
		yApplied: !1,
		zApplied: !1,
		afterY: null,
		afterZ: null,
		vectorAfter: null
	};
}
function uo(e, t) {
	return {
		kind: e.kind,
		name: e.debugName ?? null,
		path: e.debugPath ?? null,
		sourcePathId: e.debugSourcePathId ?? null,
		enabled: e.enabled !== !1,
		status: t.status,
		beforeTailPosition: X(t.beforeTailPosition),
		afterTailPosition: X(t.afterTailPosition),
		hitNormal: X(t.hitNormal),
		localHeadPosition: oo(t.details.localHeadPosition),
		localTailPositionBefore: oo(t.details.localTailPositionBefore),
		localTailPositionAfter: oo(t.details.localTailPositionAfter),
		localTailRadius: t.details.localTailRadius ?? null,
		localSphereOrigin: oo(t.details.localSphereOrigin),
		localSphereRadius: t.details.localSphereRadius ?? null,
		localCapsuleStart: oo(t.details.localCapsuleStart),
		localCapsuleEnd: oo(t.details.localCapsuleEnd),
		capsuleRadius: t.details.capsuleRadius ?? null,
		panelWidth: t.details.panelWidth ?? null,
		panelHeight: t.details.panelHeight ?? null
	};
}
function fo(e) {
	return {
		mode: e.mode,
		childCount: e.childCount,
		childNames: [...e.childNames],
		childPaths: [...e.childPaths],
		tailPosition: X(e.tailPosition)
	};
}
function po(e) {
	if (!e) return null;
	let t = e.indexOf("/");
	return t < 0 ? e : e.slice(0, t);
}
function mo(e) {
	return e ? e.endsWith("/") ? e.slice(0, -1) : e : null;
}
function ho(e) {
	return Ai(Array.isArray(e) ? new n.Vector3(e[0] ?? 0, e[1] ?? 0, e[2] ?? 0) : Ei(e, new n.Vector3()));
}
function go(e, t) {
	e.updateMatrixWorld(!0);
	let n = _o(Qi(e, t.clone()));
	return n ? {
		axis: n,
		source: "computed-local-tip"
	} : {
		axis: sa.clone(),
		source: "fallback-local-tip"
	};
}
function _o(e) {
	let t = K(e);
	return t <= 1e-5 ? null : new n.Vector3(Math.fround(e.x / t), Math.fround(e.y / t), Math.fround(e.z / t));
}
function Z(e, t, n) {
	return Q(e[t] ?? e[xo(t)]) ?? n;
}
function vo(e, t) {
	let r = e[t] ?? e[xo(t)];
	return Array.isArray(r) || typeof r == "object" && r ? ho(r) : new n.Vector3();
}
function yo(e, t, n) {
	let r = e[t] ?? e[xo(t)];
	return typeof r == "boolean" ? r : typeof r == "number" ? r !== 0 : n;
}
function bo(e, t) {
	let n = Eo(e[t] ?? e[xo(t)]);
	return Q(n?.m_PathID ?? n?.m_pathID ?? n?.pathId);
}
function xo(e) {
	return e.length > 0 ? e[0].toUpperCase() + e.slice(1) : e;
}
function So(e, t, r) {
	let i = Y(e + t);
	return n.MathUtils.clamp(Y(i - Y(Math.floor(Y(i / r)) * r)), 0, r);
}
function Co(e, t, n) {
	if (t <= 0) return 1;
	let r = Y(n * Y(aa / 4));
	e.noise1 = So(e.noise1, r, aa), e.noise2 = So(e.noise2, Y(r * Y(2.3)), aa), e.noise3 = So(e.noise3, Y(r * Y(4.9)), aa);
	let i = Y(Math.sin(e.noise1)), a = Y(Y(Math.sin(Y(e.noise2 + Y(1.7)))) * .5), o = Y(Y(Math.sin(Y(e.noise3 + Y(4.2)))) * .25), s = Y(Y(Y(i + a) + o) / 1.75);
	return Y(1 + Y(Y(t * .75) * s));
}
function wo(e, t, r) {
	return r > 0 ? n.MathUtils.euclideanModulo(e + t, r) : e + t;
}
function To(e, t) {
	return typeof e == "number" && Number.isFinite(e) ? e : t;
}
function Q(e) {
	return typeof e == "number" && Number.isFinite(e) ? e : null;
}
function Eo(e) {
	return e && typeof e == "object" ? e : null;
}
function $(e, t) {
	let n = [], r = e;
	for (; r && r !== t;) r.name && !r.name.startsWith("Loaded:") && n.unshift(r.name), r = r.parent;
	return n.join("/");
}
function Do(e, t) {
	let n = [], r = e;
	for (; r && r !== t;) r.name && !r.name.startsWith("Loaded:") && n.unshift(Oo(r.name)), r = r.parent;
	return n.join("/");
}
function Oo(e) {
	return e.replace(/_([1-9]\d*)$/, "");
}
function ko(e) {
	return e.shape?.sphere ? 0 : e.shape?.capsule ? 1 : 2;
}
var Ao = new n.Vector3();
function jo(e, t) {
	let n = Yi(e);
	if (n) return t.set(n[0], n[1], n[2], n[3], n[4], n[5], n[6], n[7], n[8], n[9], n[10], n[11], 0, 0, 0, 1);
	let r = 1, i = 0, a = 0, o = 0, s = 1, c = 0, l = 0, u = 0, d = 1, { scales: f, quaternions: p } = Pi(e);
	for (let e = 0; e < f.length; e++) {
		let t = f[e], n = p[e], m = Y(t.x), h = Y(t.y), g = Y(t.z), _ = Y(n.x), v = Y(n.y), y = Y(n.z), b = Y(n.w), x = Y(_ * 2), S = Y(v * 2), C = Y(y * 2), w = Y(_ * x), T = Y(v * S), E = Y(y * C), D = Y(_ * S), O = Y(_ * C), k = Y(v * C), A = Y(b * x), j = Y(b * S), M = Y(b * C), N = Y(1 - Y(T + E)), P = Y(D - M), F = Y(O + j), ee = Y(D + M), te = Y(1 - Y(w + E)), ne = Y(k - A), re = Y(O - j), ie = Y(k + A), ae = Y(1 - Y(w + T)), I = Y(r * m), L = Y(i * h), R = Y(a * g);
		r = Y(Y(Y(N * I) + Y(P * L)) + Y(F * R)), i = Y(Y(Y(ee * I) + Y(te * L)) + Y(ne * R)), a = Y(Y(Y(re * I) + Y(ie * L)) + Y(ae * R)), I = Y(o * m), L = Y(s * h), R = Y(c * g), o = Y(Y(Y(N * I) + Y(P * L)) + Y(F * R)), s = Y(Y(Y(ee * I) + Y(te * L)) + Y(ne * R)), c = Y(Y(Y(re * I) + Y(ie * L)) + Y(ae * R)), I = Y(l * m), L = Y(u * h), R = Y(d * g), l = Y(Y(Y(N * I) + Y(P * L)) + Y(F * R)), u = Y(Y(Y(ee * I) + Y(te * L)) + Y(ne * R)), d = Y(Y(Y(re * I) + Y(ie * L)) + Y(ae * R));
	}
	let m = Zi(e, Ao);
	return t.set(r, o, l, m.x, i, s, u, m.y, a, c, d, m.z, 0, 0, 0, 1);
}
function Mo(e, t) {
	let r = e.elements, i = r[0], a = r[4], o = r[8], s = r[1], c = r[5], l = r[9], u = r[2], d = r[6], f = r[10], p = (e, t, n, r) => Y(Y(e * t) - Y(n * r)), m = new n.Vector3(p(c, f, l, d), p(o, d, a, f), p(a, l, o, c)), h = new n.Vector3(p(l, u, s, f), p(i, f, o, u), p(o, s, i, l)), g = new n.Vector3(p(s, d, c, u), p(a, u, i, d), p(i, c, a, s)), _ = Y(Y(Y(i * m.x) + Y(a * h.x)) + Y(o * g.x));
	if (_ === 0) return t.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
	let v = new n.Vector3(r[12], r[13], r[14]), y = Y(1 / _);
	return W(m, y), W(h, y), W(g, y), t.set(m.x, m.y, m.z, -G(m, v), h.x, h.y, h.z, -G(h, v), g.x, g.y, g.z, -G(g, v), 0, 0, 0, 1);
}
var No = 0, Po = /* @__PURE__ */ new WeakMap(), Fo = [], Io = n.Object3D.prototype.updateWorldMatrix;
function Lo(e) {
	let t = Fo;
	t.length = 0;
	for (let n = e; n && Po.get(n) !== No; n = n.parent) {
		if (n.updateWorldMatrix !== Io) {
			e.updateWorldMatrix(!0, !1);
			return;
		}
		t.push(n);
	}
	for (let e = t.length - 1; e >= 0; e--) {
		let n = t[e];
		n.matrixAutoUpdate && n.updateMatrix(), n.matrixWorldAutoUpdate === !0 && (n.parent === null ? n.matrixWorld.copy(n.matrix) : n.matrixWorld.multiplyMatrices(n.parent.matrixWorld, n.matrix)), Po.set(n, No);
	}
}
function Ro(e) {
	Lo(e);
	let t = e.matrixWorld.elements, n = Math.sqrt(t[0] * t[0] + t[1] * t[1] + t[2] * t[2]);
	return e.matrixWorld.determinant() < 0 && (n = -n), Y(n);
}
function zo(e) {
	let t = e.elements;
	return Math.sqrt(t[0] * t[0] + t[1] * t[1] + t[2] * t[2]);
}
function Bo(e) {
	let t = 0, n = e;
	for (; n;) t += 1, n = n.parent;
	return t;
}
function Vo(e, t) {
	for (let n = e; n; n = n.parent) if (n === t) return !0;
	return !1;
}
//#endregion
//#region src/engine/gl/sceneOrder.js
var Ho = a.prototype, Uo = Ho.updateMatrixWorld, Wo = Ho.updateMatrix, Go = s.prototype.updateMatrixWorld, Ko = 0, qo = 1, Jo = 2;
function Yo(e) {
	return e.updateMatrix === Wo ? e.updateMatrixWorld === Uo ? qo : e.updateMatrixWorld === Go ? Jo : Ko : Ko;
}
var Xo = /* @__PURE__ */ new WeakMap(), Zo = 0;
function Qo(e) {
	let t = { fresh: !1 };
	for (let n of e) Xo.set(n, t);
	return Zo++, t;
}
function $o() {
	return Ho.updateMatrixWorld === Uo && Ho.updateMatrix === Wo && s.prototype.updateMatrixWorld === Go;
}
function es(e) {
	return e.isGroup ? 1 : e.isLOD ? 2 : e.isLight ? 3 : e.isSprite || e.isMesh || e.isLine || e.isPoints ? 4 : 0;
}
var ts = class {
	constructor() {
		this.version = -1, this.nodes = [], this.parents = /* @__PURE__ */ new Int32Array(), this.ends = /* @__PURE__ */ new Int32Array(), this.kinds = /* @__PURE__ */ new Uint8Array(), this.modes = /* @__PURE__ */ new Uint8Array(), this.forced = /* @__PURE__ */ new Uint8Array(), this.trs = /* @__PURE__ */ new Float64Array(), this.groupOrders = /* @__PURE__ */ new Float64Array(), this.positions = [], this.quaternions = [], this.scales = [], this.locals = [], this.worlds = [], this.owners = [], this.ownerList = [], this.ownersVersion = -1;
	}
	build(e) {
		let t = this.nodes;
		t.length = 0;
		let n = [], r = [e], i = [-1];
		for (; r.length > 0;) {
			let e = r.pop(), a = t.length;
			t.push(e), n.push(i.pop());
			let o = e.children;
			for (let e = o.length - 1; e >= 0; e--) r.push(o[e]), i.push(a);
		}
		let a = t.length;
		this.parents = Int32Array.from(n), this.ends = new Int32Array(a);
		for (let e = a - 1; e >= 0; e--) {
			this.ends[e] === 0 && (this.ends[e] = e + 1);
			let t = this.parents[e];
			t >= 0 && this.ends[t] < this.ends[e] && (this.ends[t] = this.ends[e]);
		}
		this.kinds = new Uint8Array(a), this.modes = new Uint8Array(a), this.forced = new Uint8Array(a), this.trs = new Float64Array(a * 10).fill(NaN), this.groupOrders = new Float64Array(a), this.positions.length = this.quaternions.length = this.scales.length = this.locals.length = this.worlds.length = 0;
		for (let e = 0; e < a; e++) {
			let n = t[e];
			this.kinds[e] = es(n), this.modes[e] = Yo(n), this.positions.push(n.position), this.quaternions.push(n.quaternion), this.scales.push(n.scale), this.locals.push(n.matrix), this.worlds.push(n.matrixWorld);
		}
		this.indices = null, this.owners = t.map((e) => Xo.get(e) ?? null), this.ownerList = [...new Set(this.owners)].filter((e) => e !== null), this.ownersVersion = Zo, this.version = Pr();
	}
	indexOf(e) {
		return this.indices === null && (this.indices = new Map(this.nodes.map((e, t) => [e, t]))), this.indices.get(e) ?? -1;
	}
}, ns = /* @__PURE__ */ new WeakMap();
function rs(e) {
	let t = ns.get(e);
	return t === void 0 && (t = new ts(), ns.set(e, t)), (t.version !== Pr() || t.ownersVersion !== Zo || !$o()) && t.build(e), t;
}
function is(e, t) {
	if (e.updateMatrixWorld !== Uo) {
		e.updateMatrixWorld(t);
		return;
	}
	let n = rs(e), { nodes: a, parents: o, ends: s, modes: c, forced: l, trs: u, positions: d, quaternions: f, scales: p, locals: m, worlds: h, owners: g } = n;
	for (let e = 0, n = a.length; e < n;) {
		let n = a[e], _ = o[e], v = _ < 0 ? t === !0 : l[_] === 1, y = c[e], b = g[e];
		if (b !== null && b.fresh === !0) {
			n.matrixWorldNeedsUpdate = !1, l[e] = 1;
			let t = f[e], i = d[e], a = p[e], o = e * 10;
			u[o] = t._x, u[o + 1] = t._y, u[o + 2] = t._z, u[o + 3] = t._w, u[o + 4] = i.x, u[o + 5] = i.y, u[o + 6] = i.z, u[o + 7] = a.x, u[o + 8] = a.y, u[o + 9] = a.z, y === Jo && n.bindMode === r && n.bindMatrixInverse.copy(n.matrixWorld).invert(), e++;
			continue;
		}
		if (y === Ko) {
			n.updateMatrixWorld(v), e = s[e];
			continue;
		}
		let x;
		if (n.matrixAutoUpdate) {
			let t = f[e], r = d[e], a = p[e], o = t._x, s = t._y, c = t._z, h = t._w, g = e * 10;
			if (v === !1 && n.matrixWorldNeedsUpdate === !1 && u[g] === o && u[g + 1] === s && u[g + 2] === c && u[g + 3] === h && u[g + 4] === r.x && u[g + 5] === r.y && u[g + 6] === r.z && u[g + 7] === a.x && u[g + 8] === a.y && u[g + 9] === a.z) {
				l[e] = 0, y === Jo && n.bindMode === i && n.bindMatrixInverse.copy(n.bindMatrix).invert(), e++;
				continue;
			}
			u[g] = o, u[g + 1] = s, u[g + 2] = c, u[g + 3] = h, u[g + 4] = r.x, u[g + 5] = r.y, u[g + 6] = r.z, u[g + 7] = a.x, u[g + 8] = a.y, u[g + 9] = a.z;
			let _ = m[e].elements, b = o + o, S = s + s, C = c + c, w = o * b, T = o * S, E = o * C, D = s * S, O = s * C, k = c * C, A = h * b, j = h * S, M = h * C, N = a.x, P = a.y, F = a.z;
			_[0] = (1 - (D + k)) * N, _[1] = (T + M) * N, _[2] = (E - j) * N, _[3] = 0, _[4] = (T - M) * P, _[5] = (1 - (w + k)) * P, _[6] = (O + A) * P, _[7] = 0, _[8] = (E + j) * F, _[9] = (O - A) * F, _[10] = (1 - (w + D)) * F, _[11] = 0, _[12] = r.x, _[13] = r.y, _[14] = r.z, _[15] = 1, x = !0;
		} else x = n.matrixWorldNeedsUpdate;
		if (x || v) {
			if (n.matrixWorldAutoUpdate === !0) {
				let t = h[e].elements, r = m[e].elements;
				if (_ < 0 && n.parent === null) for (let e = 0; e < 16; e++) t[e] = r[e];
				else {
					let e = _ < 0 ? n.parent.matrixWorld.elements : h[_].elements, i = e[0], a = e[4], o = e[8], s = e[12], c = e[1], l = e[5], u = e[9], d = e[13], f = e[2], p = e[6], m = e[10], g = e[14], v = e[3], y = e[7], b = e[11], x = e[15], S = r[0], C = r[4], w = r[8], T = r[12], E = r[1], D = r[5], O = r[9], k = r[13], A = r[2], j = r[6], M = r[10], N = r[14], P = r[3], F = r[7], ee = r[11], te = r[15];
					t[0] = i * S + a * E + o * A + s * P, t[4] = i * C + a * D + o * j + s * F, t[8] = i * w + a * O + o * M + s * ee, t[12] = i * T + a * k + o * N + s * te, t[1] = c * S + l * E + u * A + d * P, t[5] = c * C + l * D + u * j + d * F, t[9] = c * w + l * O + u * M + d * ee, t[13] = c * T + l * k + u * N + d * te, t[2] = f * S + p * E + m * A + g * P, t[6] = f * C + p * D + m * j + g * F, t[10] = f * w + p * O + m * M + g * ee, t[14] = f * T + p * k + m * N + g * te, t[3] = v * S + y * E + b * A + x * P, t[7] = v * C + y * D + b * j + x * F, t[11] = v * w + y * O + b * M + x * ee, t[15] = v * T + y * k + b * N + x * te;
				}
			}
			n.matrixWorldNeedsUpdate = !1, l[e] = 1;
		} else l[e] = 0;
		y === Jo && (n.bindMode === r ? n.bindMatrixInverse.copy(n.matrixWorld).invert() : n.bindMode === i ? n.bindMatrixInverse.copy(n.bindMatrix).invert() : console.warn("THREE.SkinnedMesh: Unrecognized bindMode: " + n.bindMode)), e++;
	}
	for (let e of n.ownerList) e.fresh = !1;
}
//#endregion
//#region src/engine/prefabNodeLookup.ts
function as(e) {
	let t = /* @__PURE__ */ new Map();
	return e.traverse((n) => {
		if (n === e || !n.name) return;
		let r = [], i = [], a = n;
		for (; a && a !== e;) a.name && (r.push(a.name), i.push(a.name.replace(/_\d+$/, ""))), a = a.parent;
		r.reverse(), i.reverse();
		for (let e = 0; e < r.length; e += 1) {
			let a = r.slice(e).join("/");
			a && t.set(a, n);
			let o = i.slice(e).join("/");
			o && t.set(o, n);
		}
	}), t;
}
//#endregion
//#region src/engine/unityConstraintRuntime.ts
var os = 7, ss = class {
	graph;
	setup;
	constraints;
	constructor(e, t, n) {
		this.graph = e, this.setup = t, e.root.updateMatrixWorld(!0);
		let r = Array.isArray(t.constraints) ? t.constraints : [];
		this.constraints = r.map((t) => us(e, t, n));
	}
	update() {
		let e = this.constraints.map(ds);
		return ls(this.setup, e);
	}
};
function cs(e, t, n) {
	if (!t) return null;
	let r = Array.isArray(t.constraints) ? t.constraints : [];
	e.root.updateMatrixWorld(!0);
	let i = r.map((t) => us(e, t, n)).map(ds);
	return e.root.updateMatrixWorld(!0), ls(t, i);
}
function ls(e, t) {
	let n = t.filter((e) => e.resolvedOwner && e.sources.length > 0 && e.sources.every((e) => e.resolvedSource)).length;
	return {
		version: e.version ?? null,
		sourceKind: e.sourceKind ?? null,
		constraintCount: t.length,
		resolvedCount: n,
		unresolvedCount: t.length - n,
		appliedCount: t.filter((e) => e.applied).length,
		warnings: Array.isArray(e.warnings) ? e.warnings.filter((e) => typeof e == "string") : [],
		constraints: t
	};
}
function us(e, t, n) {
	let r = Rs(t.type) ?? "unknown", i = Rs(t.ownerPath), a = Rs(t.ownerName), o = gs(e, i, a), s = gs(e, Rs(t.worldUpObjectPath), Rs(t.worldUpObjectName)).node, c = (Array.isArray(t.sources) ? t.sources : []).map((t) => ps(e, t, n, r !== "position"));
	return {
		source: t,
		type: r,
		ownerPath: i,
		ownerName: a,
		owner: o,
		worldUpObject: s,
		sources: c,
		sourceDebug: c.map((e) => e.debug)
	};
}
function ds(e) {
	let { source: t, type: n, ownerPath: r, ownerName: i, owner: a, worldUpObject: o, sources: s, sourceDebug: c } = e, l = (e, t) => ({
		type: n,
		status: e,
		reason: t,
		ownerPath: r,
		ownerName: i,
		resolvedOwner: !!a.node,
		applied: !1,
		sources: c
	});
	if (t.enabled === !1 || t.active === !1) return l("skipped", "constraint component is disabled");
	if (!a.node) return l("unresolved", a.reason);
	if (s.length === 0) return l("unresolved", "constraint has no source transforms");
	let u = s.find((e) => !e.node);
	if (u) return l("unresolved", u.debug.sourceName ? `source transform ${u.debug.sourceName} was not uniquely resolved` : "constraint source transform was not resolved");
	let d = s.filter(hs);
	return n === "parent" ? ks(a.node, d, t) ? fs(n, r, i, c, "parent constraint applied with height-scaled translation offsets") : l("skipped", "parent constraint has no positive source weight") : n === "rotation" ? js(a.node, d, t) ? fs(n, r, i, c, "rotation constraint applied with weighted source rotations") : l("skipped", "rotation constraint has no positive source weight") : n === "position" ? As(a.node, d, t) ? fs(n, r, i, c, "position constraint applied in the parent space") : l("skipped", "position constraint has no positive source weight") : n === "aim" ? Ms(a.node, d, t, o) ? fs(n, r, i, c, "aim constraint applied with exported aim/up vectors") : l("skipped", "aim constraint target direction or source weight was invalid") : l("skipped", `unsupported constraint type ${n}`);
}
function fs(e, t, n, r, i) {
	return {
		type: e,
		status: "applied",
		reason: i,
		ownerPath: t,
		ownerName: n,
		resolvedOwner: !0,
		applied: !0,
		sources: r
	};
}
function ps(e, t, n, r) {
	let i = Rs(t.sourcePath), a = Rs(t.sourceName), o = r ? ms(e, i, a) : gs(e, i, null), s = zs(t.weight) ?? 1, c = Is(t.translationOffset, n), l = Ls(t.rotationOffset);
	return {
		node: o.node,
		weight: s,
		translationOffset: c,
		rotationOffset: l,
		debug: {
			sourcePath: i,
			sourceName: a,
			weight: s,
			resolvedSource: !!o.node,
			translationOffset: c ? {
				x: c.x,
				y: c.y,
				z: c.z
			} : null,
			rotationOffset: l ? {
				x: l.x,
				y: l.y,
				z: l.z
			} : null
		}
	};
}
function ms(e, t, n) {
	if (n) {
		let t = null;
		if (e.root.traverse((e) => {
			!t && e.name === n && (t = e);
		}), t) return {
			node: t,
			reason: "rebound by transform name in the combined model"
		};
	}
	return gs(e, t, n);
}
function hs(e) {
	return !!e.node;
}
function gs(e, t, n) {
	if (t) {
		let n = e.nodeByPath.get(t);
		if (n) return {
			node: n,
			reason: "resolved by transform path"
		};
	}
	if (!n) return {
		node: null,
		reason: "constraint transform path and name are missing"
	};
	let r = [];
	for (let t of e.nodeByPath.values()) t.name === n && r.push(t);
	return r.length === 1 ? {
		node: r[0],
		reason: "resolved by exact transform name"
	} : r.length > 1 ? {
		node: null,
		reason: `transform name ${n} matched ${r.length} nodes`
	} : {
		node: null,
		reason: `transform name ${n} was not found`
	};
}
var _s = (e) => new n.Vector3(-e.x, e.y, e.z), vs = (e) => new n.Quaternion(e.x, -e.y, -e.z, e.w), ys = _s, bs = vs;
function xs(e) {
	return _s(e.getWorldPosition(new n.Vector3()));
}
function Ss(e) {
	return vs(J(e, new n.Quaternion()));
}
function Cs(e) {
	return new n.Quaternion().setFromEuler(new n.Euler(n.MathUtils.degToRad(e.x), n.MathUtils.degToRad(e.y), n.MathUtils.degToRad(e.z), "YXZ"));
}
function ws(e) {
	let t = new n.Euler().setFromQuaternion(e, "YXZ");
	return new n.Vector3(n.MathUtils.radToDeg(t.x), n.MathUtils.radToDeg(t.y), n.MathUtils.radToDeg(t.z));
}
function Ts(e, t) {
	let r = e.clone().normalize(), i = new n.Vector3().crossVectors(t, r);
	if (i.lengthSq() < 1e-12) return new n.Quaternion().setFromUnitVectors(new n.Vector3(0, 0, 1), r);
	i = i.normalize();
	let a = new n.Vector3().crossVectors(r, i);
	return new n.Quaternion().setFromRotationMatrix(new n.Matrix4().makeBasis(i, a, r));
}
function Es(e, t) {
	let r = e.reduce((e, t) => e + Math.max(0, t.weight), 0);
	if (r <= 0) return null;
	let i = new n.Vector3();
	for (let n of e) {
		let e = Math.max(0, n.weight);
		if (e <= 0) continue;
		let a = xs(n.node);
		t && a.add(t(n, Ss(n.node))), i.addScaledVector(a, e / r);
	}
	return i;
}
function Ds(e, t) {
	let n = null, r = 0;
	for (let i of e) {
		let e = Math.max(0, i.weight);
		e <= 0 || (n = Fs(n, t(i), r, e), r += e);
	}
	return n;
}
function Os(e, t, r, i, a = null) {
	let o = n.MathUtils.clamp(zs(t.weight) ?? 1, 0, 1), s = Ss(e.parent);
	if (i) {
		let r = s.clone().invert().multiply(i).normalize(), a = zs(t.rotationAxis) ?? os, c = t.rotationAtRest ? Ps(t.rotationAtRest) : ws(vs(e.quaternion)), l = ws(r), u = Cs(new n.Vector3(Ns(a, 1) ? l.x : c.x, Ns(a, 2) ? l.y : c.y, Ns(a, 4) ? l.z : c.z)), d = Cs(c).slerp(u, o).normalize();
		e.quaternion.copy(bs(d));
	}
	if (r && e.parent) {
		e.parent.updateWorldMatrix(!0, !1);
		let i = _s(e.parent.worldToLocal(ys(r)));
		a && i.add(a);
		let s = zs(t.translationAxis) ?? os, c = t.translationAtRest ? Ps(t.translationAtRest) : _s(e.position), l = new n.Vector3(Ns(s, 1) ? i.x : c.x, Ns(s, 2) ? i.y : c.y, Ns(s, 4) ? i.z : c.z);
		e.position.copy(ys(c.clone().lerp(l, o)));
	}
	e.updateMatrix();
}
function ks(e, t, r) {
	let i = Es(t, (e, t) => e.translationOffset ? _s(e.translationOffset).applyQuaternion(t) : new n.Vector3()), a = Ds(t, (e) => Ss(e.node).multiply(e.rotationOffset ? Cs(e.rotationOffset) : new n.Quaternion()));
	return !i || !a ? !1 : (Os(e, r, i, a), !0);
}
function As(e, t, r) {
	let i = Es(t);
	return i ? (Os(e, r, i, null, r.translationOffset ? Ps(r.translationOffset) : new n.Vector3()), !0) : !1;
}
function js(e, t, n) {
	let r = Ds(t, (e) => Ss(e.node));
	if (!r) return !1;
	let i = Ls(n.rotationOffset);
	return i && r.multiply(Cs(i)), Os(e, n, null, r), !0;
}
function Ms(e, t, r, i) {
	let a = Es(t);
	if (!a) return !1;
	let o = xs(e), s = a.clone().sub(o);
	if (s.lengthSq() < 1e-12) return !1;
	let c = Ps(r.aimVector ?? {
		x: 0,
		y: 0,
		z: 1
	}), l = Ps(r.upVector ?? {
		x: 0,
		y: 1,
		z: 0
	}), u = Ps(r.worldUpVector ?? {
		x: 0,
		y: 1,
		z: 0
	}), d;
	switch (zs(r.worldUpType) ?? 0) {
		case 1:
			d = i ? xs(i).sub(o) : new n.Vector3(0, 1, 0);
			break;
		case 2:
			d = i ? u.clone().applyQuaternion(Ss(i)) : u.clone();
			break;
		case 3:
			d = u.clone();
			break;
		case 4:
			d = null;
			break;
		default: d = new n.Vector3(0, 1, 0);
	}
	let f = d ? Ts(s, d).multiply(Ts(c, l).invert()) : new n.Quaternion().setFromUnitVectors(c.clone().normalize(), s.clone().normalize()), p = Ls(r.rotationOffset);
	return p && f.multiply(Cs(p)), Os(e, r, null, f.normalize()), !0;
}
function Ns(e, t) {
	return (e & t) !== 0;
}
function Ps(e) {
	return Ei(e, new n.Vector3());
}
function Fs(e, t, n, r) {
	if (!e) return t.clone();
	let i = t.clone();
	return e.dot(i) < 0 && i.set(-i.x, -i.y, -i.z, -i.w), e.slerp(i, r / (n + r)).normalize();
}
function Is(e, t) {
	return !e || typeof e != "object" ? null : ki(Ei(e, new n.Vector3())).multiplyScalar(t);
}
function Ls(e) {
	return !e || typeof e != "object" ? null : Ei(e, new n.Vector3());
}
function Rs(e) {
	return typeof e == "string" ? e : null;
}
function zs(e) {
	return typeof e == "number" && Number.isFinite(e) ? e : null;
}
//#endregion
//#region src/engine/unityPrefabRuntime.ts
function Bs(e, t) {
	let n = t, r = e.nodeByPath.get("body/Position");
	if (!r) throw Error("Official CharacterModel PositionNote 'body/Position' was not found.");
	return r.scale.setScalar(n), r.updateMatrix(), e.root.updateMatrixWorld(!0), r;
}
function Vs(e) {
	return e && typeof e == "object" ? e : {};
}
function Hs(e) {
	let t = Vs(Vs(Vs(e).pjskSpringBone).runtimeUnitySetup);
	return t.version === "0414" ? t : null;
}
function Us(e) {
	let t = Vs(Vs(e).nativeMeshes);
	return t.version === "0414" ? t : null;
}
function Ws(e, t) {
	for (let n of t) {
		if (!n) continue;
		let t = e.get(n);
		if (t) return {
			path: n,
			node: t
		};
	}
	return null;
}
function Gs(e) {
	return e?.parentingMode === "model_combine_setup";
}
function Ks(e, t) {
	e.parent && e.parent.remove(e), t.add(e), e.updateMatrix();
}
function qs(e, t) {
	for (; e.children.length > 0;) Ks(e.children[0], t);
}
function Js(e, t, n) {
	let r = [], i = /* @__PURE__ */ new Set();
	for (let a of t) {
		let t = e.get(a);
		t && !i.has(t) && (Ks(t, n), i.add(t), r.push(a));
	}
	return r;
}
function Ys(e, t, n) {
	e.parent && e.parent.remove(e);
	let r = /* @__PURE__ */ new Set();
	e.traverse((e) => {
		e.userData.pjskModelCombineDestroyed = !0, r.add(e);
	});
	for (let [e, n] of t.entries()) r.has(n) && t.delete(e);
	for (let [e, t] of n.entries()) r.has(t) && n.delete(e);
}
function Xs(e, t, n) {
	for (let [r, i] of e.entries()) i === t && e.set(r, n);
}
function Zs(e, t, n, r, i) {
	let a = r.childMoveSuffix ?? "_target", o = r.parentRootPath, s = r.childRootPath, c = Ws(t, [r.parentCombineNodeAPath ?? r.parentAttachPath]), l = Ws(t, [r.parentCombineNodeBPath]), u = Ws(t, [r.childCombineNodeAPath ?? r.childOriginPath]), d = Ws(t, [r.childCombineNodeBPath]), f = Ws(t, [s]);
	if (!o || !s || !c || !l || !u || !d || !f) throw Error("Official model_combine_setup paths were not fully resolved.");
	qs(l.node, d.node);
	let p = c.node.parent, m = u.node.parent;
	if (p && m) {
		for (let e of [...u.node.children]) e.name.endsWith(a) && p.attach(e);
		let e = Js(t, i, t.get(o) ?? p), n = i.filter((t) => !e.includes(t));
		if (n.length > 0) throw Error(`Official model_combine_setup head renderers were not moved: ${n.join(", ")}.`);
		let c = `${s}/${r.faceRendererName ?? "Face"}`;
		if (!e.includes(c)) throw Error(`Official model_combine_setup face renderer '${c}' was not moved.`);
		Ks(u.node, p);
	}
	return u.node.position.copy(c.node.position), u.node.quaternion.copy(c.node.quaternion), u.node.scale.copy(c.node.scale), u.node.updateMatrix(), d.node.position.copy(l.node.position), d.node.quaternion.copy(l.node.quaternion), d.node.scale.copy(l.node.scale), d.node.updateMatrix(), Xs(n, c.node, u.node), Xs(n, l.node, d.node), Ys(l.node, t, n), Ys(c.node, t, n), Ys(f.node, t, n), t.set(c.path, u.node), t.set(l.path, d.node), r.parentAttachPath && t.set(r.parentAttachPath, u.node), r.parentCombineNodeBPath && t.set(r.parentCombineNodeBPath, d.node), e.updateMatrixWorld(!0), {
		bodyNodeA: c,
		bodyNodeB: l,
		faceNodeA: u,
		faceNodeB: d
	};
}
function Qs(e, t) {
	return [...new Set((Hs(e)?.prefabGraphs ?? []).flatMap((e) => e.renderers ?? []).filter((e) => e.typeName === "SkinnedMeshRenderer").map((e) => e.transformPath).filter((e) => !!(e && e.startsWith(`${t}/`))))];
}
function $s(e, t) {
	let n = Hs(e), r = n?.bodyHeadAssembly?.childRootPath, i = t.rendererTransformPath;
	if (!r || !i?.startsWith(`${r}/`)) return !1;
	let a = (n.prefabGraphs ?? []).flatMap((e) => e.renderers ?? []).filter((e) => e.transformPath === i);
	return a.length > 0 && a.every((e) => e.typeName !== "SkinnedMeshRenderer");
}
function ec(e, t) {
	return (Us(e)?.meshes ?? []).find((e) => e.rendererTransformPath?.startsWith(`${t}/`) && typeof e.rootBonePath == "string")?.rootBonePath ?? null;
}
function tc(e, t) {
	let n = e, r = /* @__PURE__ */ new Set();
	for (; typeof n.parentPathId == "number";) {
		if (typeof n.pathId == "number" && !r.add(n.pathId)) throw Error(`Runtime prefab graph contains a parent cycle at PathID ${n.pathId}.`);
		let e = t.get(n.parentPathId);
		if (!e) break;
		n = e;
	}
	return n;
}
function nc(e) {
	let t = e.transformPath?.split("/")[0];
	return t ? `${e.runtimePartIndex ?? -1}:${t}` : null;
}
function rc(e, t) {
	let n = /* @__PURE__ */ new Map();
	for (let r of Us(e)?.meshes ?? []) {
		if (typeof r.rendererTransformPathId != "number") continue;
		let e = t.get(r.rendererTransformPathId);
		if (!e) continue;
		let i = tc(e, t), a = nc(e);
		if (!a || typeof i.pathId != "number") continue;
		let o = n.get(a);
		if (o !== void 0 && o !== i.pathId) throw Error(`Runtime native meshes reference multiple Unity prefab instances for '${a}' (${o}, ${i.pathId}).`);
		n.set(a, i.pathId);
	}
	return n;
}
function ic(e, t) {
	let r = t.prefabGraphs ?? [], i = new n.Group();
	i.name = "UnityPrefabSourceRoot", i.userData.pjskUnityPrefabSourceGraph = !0;
	let a = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map();
	for (let e of r) for (let t of e.transforms ?? []) typeof t.pathId != "number" || !t.transformPath || (o.set(t.pathId, t), c.set(t.transformPath, (c.get(t.transformPath) ?? 0) + 1));
	let l = new Set([...c.entries()].filter(([, e]) => e > 1).map(([e]) => e)), u = rc(e, o);
	for (let e of r) for (let t of e.transforms ?? []) {
		if (typeof t.pathId != "number" || !t.transformPath) continue;
		let e = new n.Object3D();
		e.name = t.name ?? t.transformPath.split("/").pop() ?? `path_${t.pathId}`, e.userData.pjskTransformPath = t.transformPath, e.userData.pjskRuntimePartIndex = t.runtimePartIndex, e.userData.pjskPoseRoot = t.poseRoot ?? null, e.position.copy(ki(Ei(t.localPosition, new n.Vector3()))), e.quaternion.copy(ji(Di(t.localRotation))), e.scale.copy(Ei(t.localScale, new n.Vector3(1, 1, 1))), e.updateMatrix(), a.set(t.pathId, e);
		let r = tc(t, o), i = u.get(nc(t) ?? "");
		(i === void 0 || i === r.pathId || !s.has(t.transformPath)) && s.set(t.transformPath, e);
	}
	for (let [e, t] of a.entries()) {
		let n = o.get(e)?.parentPathId;
		((typeof n == "number" ? a.get(n) : null) ?? i).add(t);
	}
	return i.updateMatrixWorld(!0), {
		root: i,
		nodeByPath: s,
		nodeByPathId: a,
		ambiguousPaths: l
	};
}
function ac(e, t) {
	let n = Hs(e);
	if (!n?.prefabGraphs?.length) return null;
	let { root: r, nodeByPath: i, nodeByPathId: a, ambiguousPaths: o } = ic(e, n);
	r.updateMatrixWorld(!0);
	let s = sc(r), c = n.bodyHeadAssembly;
	if (!Gs(c)) throw Error("Runtime package must provide the official model_combine_setup body/head assembly.");
	let l = Ws(i, [c.parentAttachPath]), u = Ws(i, [c.childRootPath]), d = Ws(i, [c.childOriginPath]);
	if (!l || !u || !d) throw Error("Official model_combine_setup body/head roots were not fully resolved.");
	let f = Qs(e, u.path), p = Zs(r, i, a, c, f), m = ec(e, l.path.split("/")[0]), h = m ? i.get(m) ?? null : null, g = sc(r), _ = s - g, v = [];
	if (t) {
		let e = as(t);
		for (let [t, n] of i.entries()) {
			let r = e.get(t);
			r && v.push({
				source: n,
				target: r
			});
		}
	}
	let y = {
		active: !0,
		sourcePath: p.bodyNodeA.path,
		targetPath: p.faceNodeA.path,
		reason: null,
		setupVersion: String(n.version ?? ""),
		mountedHeadRootCount: 1,
		mountedHeadOriginPaths: [p.faceNodeA.path],
		assemblyCounts: {
			inputTransforms: s,
			retainedTransforms: g,
			removedTransforms: _,
			capturedCommonRemovedTransforms: 14,
			removedAtLeastCapturedCommonCount: _ >= 14
		},
		targetCount: v.length,
		targetPaths: v.slice(0, 24).map((e) => String(e.source.userData.pjskTransformPath ?? e.source.name)),
		keyNodes: {
			runtimeMount: null,
			modelCombineBodyNeck: Cc(p.bodyNodeA.node, r),
			modelCombineFaceNeck: Cc(p.faceNodeA.node, r)
		}
	};
	return {
		root: r,
		nodeByPath: i,
		nodeByPathId: a,
		ambiguousPaths: o,
		meshCarrierBindings: v,
		bodyAttach: p.faceNodeA.node,
		bodyAttachPath: l.path,
		headRoot: p.faceNodeA.node,
		headRootPath: p.faceNodeA.path,
		headOrigin: p.faceNodeA.node,
		headOriginPath: p.faceNodeA.path,
		bodyRootBone: h,
		bodyRootBonePath: m,
		headRendererPaths: f,
		debug: y
	};
}
function oc(e) {
	let t = Hs(e);
	if (!t?.prefabGraphs?.length) return null;
	let { root: n, nodeByPath: r, nodeByPathId: i, ambiguousPaths: a } = ic(e, t), o = sc(n);
	return {
		root: n,
		nodeByPath: r,
		nodeByPathId: i,
		ambiguousPaths: a,
		meshCarrierBindings: [],
		bodyAttach: null,
		bodyAttachPath: null,
		headRoot: null,
		headRootPath: null,
		headOrigin: null,
		headOriginPath: null,
		bodyRootBone: null,
		bodyRootBonePath: null,
		headRendererPaths: [],
		debug: {
			active: !1,
			sourcePath: null,
			targetPath: null,
			reason: "single part prefab (no model_combine_setup)",
			setupVersion: String(t.version ?? ""),
			mountedHeadRootCount: 0,
			mountedHeadOriginPaths: [],
			assemblyCounts: {
				inputTransforms: o,
				retainedTransforms: o,
				removedTransforms: 0,
				capturedCommonRemovedTransforms: 0,
				removedAtLeastCapturedCommonCount: !1
			},
			targetCount: 0,
			targetPaths: [],
			keyNodes: {
				runtimeMount: null,
				modelCombineBodyNeck: null,
				modelCombineFaceNeck: null
			}
		}
	};
}
function sc(e) {
	let t = 0;
	return e.traverse((n) => {
		n !== e && (t += 1);
	}), t;
}
function cc(e, t) {
	let r = Us(t), i = r?.meshes ?? [];
	if (!r || i.length === 0) return {
		meshCount: 0,
		boneCount: e.nodeByPath.size,
		skinnedMeshCount: 0,
		skinBindings: [],
		error: "Unity runtime nativeMeshes version 0414 is missing or empty.",
		warnings: r?.warnings ?? []
	};
	let a = 0, o = 0, s = [], c = [...r.warnings ?? []], l = [];
	e.root.updateMatrixWorld(!0);
	for (let r of i) {
		if ($s(t, r)) continue;
		let i = r.rendererTransformPath, u = r.bonePaths ?? [], d = r.bonePathIds ?? [], f = [
			...typeof r.rendererTransformPathId == "number" ? [] : [i],
			...d.length === 0 ? u : [],
			...typeof r.rootBonePathId == "number" ? [] : [r.rootBonePath]
		].filter((t) => !!(t && e.ambiguousPaths.has(t)));
		if (f.length > 0) {
			let e = `Native mesh '${r.meshPath ?? r.meshName ?? "<unnamed>"}' has an ambiguous legacy PathID-less skin binding (${[...new Set(f)].join(", ")}); regenerate it with a current Haruki-3D-Exporter.`;
			c.push(e), l.push(e);
			continue;
		}
		if (d.length > 0 && d.length !== u.length) {
			let e = `Native mesh '${r.meshPath ?? r.meshName ?? "<unnamed>"}' has ${u.length} bone paths but ${d.length} bone PathIDs; regenerate it with a current Haruki-3D-Exporter.`;
			c.push(e), l.push(e);
			continue;
		}
		let p = typeof r.rendererTransformPathId == "number" ? e.nodeByPathId.get(r.rendererTransformPathId) : i ? e.nodeByPath.get(i) : null;
		if (!p) {
			let e = `Native mesh '${r.meshPath ?? r.meshName ?? "<unnamed>"}' skipped: renderer transform '${i ?? "<null>"}' was not found.`;
			c.push(e), l.push(e);
			continue;
		}
		let m = fc(r);
		if (!m) {
			let e = `Native mesh '${r.meshPath ?? r.meshName ?? "<unnamed>"}' skipped: invalid geometry payload.`;
			c.push(e), l.push(e);
			continue;
		}
		let h = r.submeshes ?? [];
		if (h.length === 0 || m.groups.length !== h.length) {
			m.dispose();
			let e = `Native mesh '${r.meshPath ?? r.meshName ?? "<unnamed>"}' has no exact submesh/material-slot mapping.`;
			c.push(e), l.push(e);
			continue;
		}
		let g = h.map((e, t) => {
			if (!e.materialKey || typeof e.slotIndex != "number") throw Error(`Native mesh '${r.meshPath ?? r.meshName ?? "<unnamed>"}' has a submesh without material identity; regenerate it with Haruki-3D-Exporter materialKey runtime support.`);
			if (e.slotIndex !== t) throw Error(`Native mesh '${r.meshPath ?? r.meshName ?? "<unnamed>"}' material slot ${e.slotIndex} is out of order; expected ${t}.`);
			let i = new n.MeshBasicMaterial({
				color: 16777215,
				vertexColors: m.hasAttribute("color")
			});
			return i.name = e.materialName ?? r.meshName ?? r.meshPath ?? "native_material", i.userData.pjskMaterialKey = e.materialKey, i.userData.pjskMaterialSlotIndex = e.slotIndex, i.userData.pjskPlaceholderMaterial = !0, i;
		}), _ = r.meshName ?? r.meshPath?.split("/").pop() ?? "UnityNativeMesh", v = u.map((t, n) => t === "" ? p : d.length > 0 ? e.nodeByPathId.get(d[n]) : e.nodeByPath.get(t)).filter((e) => !!e), y, b = null, x = [];
		if (u.length > 0) {
			if (v.length !== u.length) {
				let e = `Native mesh '${r.meshPath ?? _}' skipped: ${u.length - v.length} skin bones were unresolved.`;
				c.push(e), l.push(e), m.dispose();
				continue;
			}
			let e = new n.SkinnedMesh(m, g);
			y = e, b = e, x = v, o += 1;
		} else y = new n.Mesh(m, g);
		if (y.name = _, y.userData.pjskNativeUnityMesh = !0, y.userData.pjskPartKind = r.partKind ?? null, y.userData.pjskRendererPathId = r.rendererPathId ?? null, y.frustumCulled = !1, p.add(y), b) {
			e.root.updateMatrixWorld(!0), b.updateMatrixWorld(!0);
			let t = dc(r, x.length, c), a = b.matrixWorld.clone();
			if (t.length > 0) {
				let e = a.clone().invert();
				for (let n of t) n.multiply(e);
			}
			let o = new n.Skeleton(x, t.length > 0 ? t : void 0);
			t.length === 0 && o.calculateInverses(), b.bind(o, a);
			let l = lc(x[0], o.boneInverses[0]), u = uc(x, o.boneInverses), d = i && e.headRendererPaths.includes(i) ? e.bodyRootBone ?? null : typeof r.rootBonePathId == "number" ? e.nodeByPathId.get(r.rootBonePathId) ?? null : r.rootBonePath ? e.nodeByPath.get(r.rootBonePath) ?? null : null;
			y.userData.pjskUnityRootBone = d, s.push({
				meshName: _,
				partKind: r.partKind ?? null,
				rendererTransformPath: i ?? null,
				rootBonePath: r.rootBonePath ?? null,
				rootBoneResolved: typeof r.rootBonePathId == "number" ? e.nodeByPathId.has(r.rootBonePathId) : r.rootBonePath ? e.nodeByPath.has(r.rootBonePath) : !1,
				effectiveRootBonePath: i && e.headRendererPaths.includes(i) ? e.bodyRootBonePath : r.rootBonePath ?? null,
				effectiveRootBoneResolved: i && e.headRendererPaths.includes(i) ? !!e.bodyRootBone : typeof r.rootBonePathId == "number" ? e.nodeByPathId.has(r.rootBonePathId) : r.rootBonePath ? e.nodeByPath.has(r.rootBonePath) : !1,
				boneCount: x.length,
				...l,
				...u
			});
		}
		a += 1;
	}
	return e.root.updateMatrixWorld(!0), {
		meshCount: a,
		boneCount: e.nodeByPath.size,
		skinnedMeshCount: o,
		skinBindings: s,
		error: l.length > 0 ? l.join(" ") : a > 0 ? null : "Unity runtime nativeMeshes did not produce any renderable mesh.",
		warnings: c
	};
}
function lc(e, t) {
	let r = new n.Matrix4().multiplyMatrices(e.matrixWorld, t), i = new n.Vector3(), a = new n.Quaternion(), o = new n.Vector3();
	return r.decompose(i, a, o), {
		restTranslation: xc(i),
		restScale: xc(o)
	};
}
function uc(e, t) {
	if (e.length < 2 || t.length !== e.length) return {
		restMatrixSpread: 0,
		restMatrixSpreadBonePath: null
	};
	let r = new n.Matrix4().multiplyMatrices(e[0].matrixWorld, t[0]), i = new n.Matrix4(), a = 0, o = null;
	for (let n = 1; n < e.length; n += 1) {
		i.multiplyMatrices(e[n].matrixWorld, t[n]);
		for (let t = 0; t < 16; t += 1) {
			let s = Math.abs(i.elements[t] - r.elements[t]);
			s > a && (a = s, o = String(e[n].userData.pjskTransformPath ?? e[n].name));
		}
	}
	let s = Number(a.toFixed(6));
	return {
		restMatrixSpread: s,
		restMatrixSpreadBonePath: s > 0 ? o : null
	};
}
function dc(e, t, r) {
	let i = e.boneInverseBindMatrices ?? [];
	if (t === 0 || i.length === 0) {
		if (t === 0 && i.length === 0) return [];
		throw Error(`Native mesh inverse bind matrices are missing for ${t} bones.`);
	}
	if (i.length !== t * 16) throw Error(`Native mesh '${e.meshPath ?? e.meshName ?? "<unnamed>"}' has ${i.length} inverse bind matrix floats for ${t} bones; expected ${t * 16}.`);
	let a = [];
	for (let e = 0; e < i.length; e += 16) a.push(new n.Matrix4().fromArray(i, e));
	return a;
}
function fc(e) {
	let t = e.positions ?? [];
	if (t.length === 0 || t.length % 3 != 0) return null;
	let r = t.length / 3, i = new n.BufferGeometry();
	if (i.setAttribute("position", new n.Float32BufferAttribute(t, 3)), pc(e, "normals", r * 3), pc(e, "tangents", r * 4), pc(e, "uv0", r * 2), pc(e, "uv1", r * 2), pc(e, "uv2", r * 2), pc(e, "colors", r * 4), pc(e, "skinIndices", r * 4), pc(e, "skinWeights", r * 4), (e.skinIndices?.length ?? 0) !== (e.skinWeights?.length ?? 0)) throw Error(`Native mesh '${e.meshPath ?? e.meshName ?? "<unnamed>"}' has incomplete skin indices/weights.`);
	(e.normals?.length ?? 0) > 0 && i.setAttribute("normal", new n.Float32BufferAttribute(e.normals, 3)), (e.tangents?.length ?? 0) > 0 && i.setAttribute("tangent", new n.Float32BufferAttribute(e.tangents, 4)), (e.uv0?.length ?? 0) > 0 && i.setAttribute("uv", new n.Float32BufferAttribute(e.uv0, 2)), (e.uv1?.length ?? 0) > 0 && i.setAttribute("uv1", new n.Float32BufferAttribute(e.uv1, 2)), (e.uv2?.length ?? 0) > 0 && i.setAttribute("uv2", new n.Float32BufferAttribute(e.uv2, 2)), (e.colors?.length ?? 0) > 0 && i.setAttribute("color", new n.Float32BufferAttribute(e.colors, 4)), (e.skinIndices?.length ?? 0) > 0 && i.setAttribute("skinIndex", new n.Uint16BufferAttribute(e.skinIndices, 4)), (e.skinWeights?.length ?? 0) > 0 && i.setAttribute("skinWeight", new n.Float32BufferAttribute(e.skinWeights, 4));
	let a = (e.submeshes ?? []).reduce((e, t) => e + (t.indices?.length ?? 0), 0), o = r > 65536 ? new Uint32Array(a) : new Uint16Array(a), s = 0;
	for (let t of e.submeshes ?? []) {
		let n = t.indices ?? [];
		if (n.length === 0 || n.some((e) => !Number.isInteger(e) || e < 0 || e >= r)) throw Error(`Native mesh '${e.meshPath ?? e.meshName ?? "<unnamed>"}' has invalid submesh indices.`);
		o.set(n, s), i.addGroup(s, n.length, i.groups.length), s += n.length;
	}
	o.length > 0 && i.setIndex(new n.BufferAttribute(o, 1));
	let c = [], l = [], u = [], d = /* @__PURE__ */ new Set();
	for (let t of e.morphTargets ?? []) {
		let i = t.name;
		if (typeof i != "string" || i.trim().length === 0) throw Error(`Native mesh '${e.meshPath ?? e.meshName ?? "<unnamed>"}' has a morph target without a name.`);
		if (d.has(i)) throw Error(`Native mesh '${e.meshPath ?? e.meshName ?? "<unnamed>"}' has duplicate target name '${i}'.`);
		if (d.add(i), t.hasPositionDeltas !== !0) throw Error(`Native morph target '${i}' must explicitly declare position deltas present with hasPositionDeltas=true.`);
		if (typeof t.hasNormalDeltas != "boolean") throw Error(`Native morph target '${i}' must explicitly declare hasNormalDeltas.`);
		if (typeof t.hasTangentDeltas != "boolean") throw Error(`Native morph target '${i}' must explicitly declare hasTangentDeltas.`);
		let a = t.indices, o = t.positionDeltas, s = t.normalDeltas, f = t.tangentDeltas;
		if (!a) throw Error(`Native morph target '${i}' must contain an indices array.`);
		if (!o || o.length !== a.length * 3) throw Error(`Native morph target '${i}' has invalid positionDeltas length.`);
		if (!s || s.length !== (t.hasNormalDeltas ? a.length * 3 : 0)) throw Error(`Native morph target '${i}' has invalid normalDeltas length for hasNormalDeltas=${t.hasNormalDeltas}.`);
		if (!f || f.length !== (t.hasTangentDeltas ? a.length * 3 : 0)) throw Error(`Native morph target '${i}' has invalid tangentDeltas length for hasTangentDeltas=${t.hasTangentDeltas}.`);
		if (!Array.from(o).every(Number.isFinite) || !Array.from(s).every(Number.isFinite) || !Array.from(f).every(Number.isFinite)) throw Error(`Native morph target '${i}' delta arrays must contain only finite numbers.`);
		let p = new Float32Array(r * 3), m = t.hasNormalDeltas ? new Float32Array(r * 3) : null, h = t.hasTangentDeltas ? new Float32Array(r * 3) : null, g = /* @__PURE__ */ new Set();
		for (let e = 0; e < a.length; e += 1) {
			let t = a[e];
			if (!Number.isInteger(t) || t < 0 || t >= r) throw Error(`Native morph target '${i}' has invalid vertex index ${t}.`);
			if (g.has(t)) throw Error(`Native morph target '${i}' has duplicate vertex index ${t}.`);
			g.add(t), p[t * 3] = o[e * 3], p[t * 3 + 1] = o[e * 3 + 1], p[t * 3 + 2] = o[e * 3 + 2], m && (m[t * 3] = s[e * 3], m[t * 3 + 1] = s[e * 3 + 1], m[t * 3 + 2] = s[e * 3 + 2]), h && (h[t * 3] = f[e * 3], h[t * 3 + 1] = f[e * 3 + 1], h[t * 3 + 2] = f[e * 3 + 2]);
		}
		let _ = new n.BufferAttribute(p, 3);
		if (_.name = i, c.push(_), m) {
			let e = new n.BufferAttribute(m, 3);
			e.name = i, l.push(e);
		}
		if (h) {
			let e = new n.BufferAttribute(h, 3);
			e.name = i, u.push(e);
		}
	}
	if (c.length > 0 && (i.morphAttributes.position = c, i.morphTargetsRelative = !0), l.length > 0 && l.length !== c.length) throw Error(`Native mesh '${e.meshPath ?? e.meshName ?? "<unnamed>"}' has mixed normal delta presence across morph targets.`);
	if (l.length > 0 && (i.morphAttributes.normal = l), u.length > 0 && u.length !== c.length) throw Error(`Native mesh '${e.meshPath ?? e.meshName ?? "<unnamed>"}' has mixed tangent delta presence across morph targets.`);
	if (u.length > 0) {
		let e = i.morphAttributes;
		e.tangent = u;
	}
	return i.computeBoundingSphere(), i;
}
function pc(e, t, n) {
	let r = e[t] ?? [];
	if (r.length !== 0 && r.length !== n) throw Error(`Native mesh '${e.meshPath ?? e.meshName ?? "<unnamed>"}' attribute '${t}' has ${r.length} values; expected ${n}.`);
}
function mc(e, t, n, r, i = !0) {
	let a = null;
	i && (is(e.root, !0), a = r ? r.update() : cs(e, Hs(t)?.constraintSetup, n));
	for (let t of e.meshCarrierBindings) t.target.position.copy(t.source.position), t.target.quaternion.copy(t.source.quaternion), t.target.scale.copy(t.source.scale), t.target.updateMatrix();
	return is(e.root, !0), a;
}
function hc(e, t, n) {
	let r = Hs(t)?.constraintSetup;
	return r ? new ss(e, r, n) : null;
}
function gc(e, t, n) {
	let r = {
		...e?.debug ?? n,
		setupVersion: _c(t)
	};
	if (!e) return r;
	let i = e.root;
	i.updateMatrixWorld(!0);
	let a = Hs(t)?.bodyHeadAssembly, o = as(i), s = (t) => {
		let n = Ws(e.nodeByPath, t) ?? vc(o, t);
		return n ? Cc(n.node, i) : null;
	}, c = s([
		a?.parentCombineNodeAPath ?? "",
		e.debug.sourcePath ?? "",
		"body/Position/PositionOffset/Hip/Waist/Spine/Chest/Neck",
		"body/Position/Hip/Waist/Spine/Chest/Neck"
	]), l = s([
		a?.parentCombineNodeBPath ?? "",
		e.debug.sourcePath ? `${e.debug.sourcePath}/Head` : "",
		"body/Position/PositionOffset/Hip/Waist/Spine/Chest/Neck/Head",
		"body/Position/Hip/Waist/Spine/Chest/Neck/Head"
	]), u = s(["face/Position"]), d = s([
		a?.childCombineNodeAPath ?? "",
		e.debug.targetPath ?? "",
		"face/Position/Hip/Waist/Spine/Chest/Neck"
	]), f = s([
		a?.childCombineNodeBPath ?? "",
		e.debug.targetPath ? `${e.debug.targetPath}/Head` : "",
		"face/Position/Hip/Waist/Spine/Chest/Neck/Head"
	]), p = s(["mdl_chr_IDL_A_00/Position", "mdl_chr_IDL_A_00/Position_4"]);
	return {
		...r,
		positionRoots: wc(i),
		assemblyDistances: {
			bodyNeckToFaceNeck: null,
			bodyHeadToFaceHead: null
		},
		keyNodes: {
			...r.keyNodes ?? {},
			bodyNeck: c,
			bodyHead: l,
			facePosition: u,
			faceNeck: d,
			faceHead: f,
			meshContainerPosition: p
		}
	};
}
function _c(e) {
	return Hs(e) ? "0414" : "";
}
function vc(e, t) {
	for (let n of t) {
		let t = e.get(n);
		if (t) return {
			node: t,
			path: n
		};
	}
	return null;
}
function yc(e) {
	return e.replace(/_\d+$/, "");
}
function bc(e, t, n = !1) {
	let r = [], i = e;
	for (; i && i !== t;) i.name && r.push(n ? yc(i.name) : i.name), i = i.parent;
	return r.reverse().join("/");
}
function xc(e) {
	return {
		x: Number(e.x.toFixed(5)),
		y: Number(e.y.toFixed(5)),
		z: Number(e.z.toFixed(5))
	};
}
function Sc(e) {
	return {
		x: Number(e.x.toFixed(5)),
		y: Number(e.y.toFixed(5)),
		z: Number(e.z.toFixed(5)),
		w: Number(e.w.toFixed(5))
	};
}
function Cc(e, t) {
	e.updateMatrixWorld(!0);
	let r = new n.Vector3(), i = new n.Quaternion(), a = new n.Vector3(0, 0, 1);
	return e.getWorldPosition(r), J(e, i), a.applyQuaternion(i).normalize(), {
		path: bc(e, t),
		canonicalPath: bc(e, t, !0),
		parentPath: e.parent && e.parent !== t ? bc(e.parent, t) : null,
		destroyed: e.userData.pjskModelCombineDestroyed === !0,
		localPosition: xc(e.position),
		localQuaternion: Sc(e.quaternion),
		worldPosition: xc(r),
		worldQuaternion: Sc(i),
		worldForward: xc(a)
	};
}
function wc(e) {
	let t = [], n = /* @__PURE__ */ new Set();
	return e.updateMatrixWorld(!0), e.traverse((r) => {
		if (r === e || !r.name || n.has(r)) return;
		let i = bc(r, e, !0), a = i === "face/Position", o = i === "body/Position", s = i.endsWith("/Position") && i.split("/").some((e) => e.startsWith("mdl_chr_"));
		!a && !o && !s || (n.add(r), t.push(Cc(r, e)));
	}), t;
}
//#endregion
export { bt as A, l as B, Ar as C, jt as D, er as E, j as F, S as I, m as L, vt as M, _t as N, zt as O, ze as P, u as R, fi as S, kr as T, Vr as _, cc as a, ii as b, as as c, is as d, ca as f, Oi as g, J as h, hc as i, St as j, Rt as k, Qo as l, ji as m, oc as n, gc as o, Sa as p, ac as r, mc as s, Bs as t, rs as u, Xr as v, Or as w, pi as x, oi as y, d as z };
