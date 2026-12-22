//#region src/original/unityFile.ts
var e = new TextDecoder("utf-8", { fatal: !0 });
function t(e, t) {
	if (!e) throw Error(t);
}
var n = class {
	bytes;
	little;
	view;
	offset = 0;
	constructor(e, t = !1) {
		this.bytes = e, this.little = t, this.view = new DataView(e.buffer, e.byteOffset, e.byteLength);
	}
	ensure(e) {
		t(e >= 0 && this.offset + e <= this.bytes.length, "truncated Unity data");
	}
	take(e) {
		this.ensure(e);
		let t = this.bytes.subarray(this.offset, this.offset + e);
		return this.offset += e, t;
	}
	u8() {
		return this.ensure(1), this.bytes[this.offset++];
	}
	i8() {
		return this.ensure(1), this.view.getInt8(this.offset++);
	}
	u16() {
		this.ensure(2);
		let e = this.view.getUint16(this.offset, this.little);
		return this.offset += 2, e;
	}
	i16() {
		this.ensure(2);
		let e = this.view.getInt16(this.offset, this.little);
		return this.offset += 2, e;
	}
	u32() {
		this.ensure(4);
		let e = this.view.getUint32(this.offset, this.little);
		return this.offset += 4, e;
	}
	i32() {
		this.ensure(4);
		let e = this.view.getInt32(this.offset, this.little);
		return this.offset += 4, e;
	}
	i64() {
		this.ensure(8);
		let e = this.view.getBigInt64(this.offset, this.little);
		return this.offset += 8, e;
	}
	u64() {
		this.ensure(8);
		let e = this.view.getBigUint64(this.offset, this.little);
		return this.offset += 8, e;
	}
	f32() {
		this.ensure(4);
		let e = this.view.getFloat32(this.offset, this.little);
		return this.offset += 4, e;
	}
	f64() {
		this.ensure(8);
		let e = this.view.getFloat64(this.offset, this.little);
		return this.offset += 8, e;
	}
	align(e = 4) {
		let t = (e - this.offset % e) % e;
		this.ensure(t), this.offset += t;
	}
	cstring() {
		let n = this.bytes.indexOf(0, this.offset);
		t(n >= 0, "unterminated Unity string");
		let r = e.decode(this.bytes.subarray(this.offset, n));
		return this.offset = n + 1, r;
	}
	count(e = 2147483647) {
		let n = this.i32();
		return t(n >= 0 && n <= e, `invalid Unity array length ${n}`), n;
	}
};
function r(e, n) {
	return t(e >= 0n && e <= BigInt(2 ** 53 - 1), `${n} out of range`), Number(e);
}
function i(e, n) {
	let r = new Uint8Array(n), i = 0, a = 0, o = e.length;
	for (; i < o;) {
		let s = e[i++], c = s >>> 4;
		if (c === 15) {
			let t;
			do
				t = e[i++], c += t;
			while (t === 255);
		}
		if (t(i + c <= o && a + c <= n, "LZ4 literal run out of range"), r.set(e.subarray(i, i + c), a), i += c, a += c, i >= o) break;
		let l = e[i] | e[i + 1] << 8;
		i += 2, t(l > 0 && l <= a, "invalid LZ4 match distance");
		let u = s & 15;
		if (u === 15) {
			let t;
			do
				t = e[i++], u += t;
			while (t === 255);
		}
		u += 4, t(a + u <= n, "LZ4 match out of range");
		let d = a - l;
		if (l >= u) r.copyWithin(a, d, d + u), a += u;
		else for (let e = 0; e < u; e++) r[a++] = r[d++];
	}
	return t(a === n, "LZ4 output size mismatch"), r;
}
function a(e, n, r) {
	let a = r & 63;
	return a === 0 ? (t(e.length === n, "uncompressed UnityFS block size mismatch"), e) : (t(a === 2 || a === 3, `unsupported UnityFS block compression ${a}`), i(e, n));
}
function o(e) {
	let i = new n(e);
	t(i.cstring() === "UnityFS", "not a UnityFS bundle");
	let o = i.u32();
	t(o === 8, `unsupported UnityFS version ${o}`);
	let s = i.cstring(), c = i.cstring();
	t(r(i.i64(), "UnityFS size") === e.length, "UnityFS size mismatch");
	let l = i.u32(), u = i.u32(), d = i.u32();
	i.align(16);
	let f = i.offset, p = (d & 128) != 0, m = p ? e.length - l : f, h = new n(a(e.subarray(m, m + l), u, d));
	h.take(16);
	let g = Array.from({ length: h.count(1 << 20) }, () => ({
		size: h.u32(),
		compressed: h.u32(),
		flags: h.u16()
	})), _ = Array.from({ length: h.count(65536) }, () => ({
		offset: r(h.i64(), "node offset"),
		size: r(h.i64(), "node size"),
		flags: h.u32(),
		path: h.cstring()
	})), v = p ? f : m + l;
	d & 512 && (v = Math.ceil(v / 16) * 16);
	let y = g.reduce((e, t) => e + t.size, 0), b;
	if (g.every((e) => (e.flags & 63) == 0)) b = e.subarray(v, v + y), t(b.length === y, "truncated UnityFS data");
	else {
		b = new Uint8Array(y);
		let t = 0;
		for (let n of g) b.set(a(e.subarray(v, v + n.compressed), n.size, n.flags), t), v += n.compressed, t += n.size;
	}
	let x = /* @__PURE__ */ new Map();
	for (let e of _) t(e.offset + e.size <= b.length && !x.has(e.path), `invalid UnityFS node ${e.path}`), x.set(e.path, {
		path: e.path,
		flags: e.flags,
		bytes: b.subarray(e.offset, e.offset + e.size)
	});
	return {
		unityVersion: s,
		unityRevision: c,
		nodes: x
	};
}
var s = new TextEncoder().encode((/* @__PURE__ */ "AABB.AnimationClip.AnimationCurve.AnimationState.Array.Base.BitField.bitset.bool.char.ColorRGBA.Component.data.deque.double.dynamic_array.FastPropertyName.first.float.Font.GameObject.Generic Mono.GradientNEW.GUID.GUIStyle.int.list.long long.map.Matrix4x4f.MdFour.MonoBehaviour.MonoScript.m_ByteSize.m_Curve.m_EditorClassIdentifier.m_EditorHideFlags.m_Enabled.m_ExtensionPtr.m_GameObject.m_Index.m_IsArray.m_IsStatic.m_MetaFlag.m_Name.m_ObjectHideFlags.m_PrefabInternal.m_PrefabParentObject.m_Script.m_StaticEditorFlags.m_Type.m_Version.Object.pair.PPtr<Component>.PPtr<GameObject>.PPtr<Material>.PPtr<MonoBehaviour>.PPtr<MonoScript>.PPtr<Object>.PPtr<Prefab>.PPtr<Sprite>.PPtr<TextAsset>.PPtr<Texture>.PPtr<Texture2D>.PPtr<Transform>.Prefab.Quaternionf.Rectf.RectInt.RectOffset.second.set.short.size.SInt16.SInt32.SInt64.SInt8.staticvector.string.TextAsset.TextMesh.Texture.Texture2D.Transform.TypelessData.UInt16.UInt32.UInt64.UInt8.unsigned int.unsigned long long.unsigned short.vector.Vector2f.Vector3f.Vector4f.m_ScriptingClassIdentifier.Gradient.Type*.int2_storage.int3_storage.BoundsInt.m_CorrespondingSourceObject.m_PrefabInstance.m_PrefabAsset.FileSize.Hash128.RenderingLayerMask.fixed_array.EntityId.".split(".")).join("\0")), c = 16384;
function l(e, t) {
	return (n, r, i) => {
		let a = e.BYTES_PER_ELEMENT;
		if (i) {
			let t = new ArrayBuffer(r * a);
			return new Uint8Array(t).set(n.subarray(0, r * a)), new e(t, 0, r);
		}
		let o = new DataView(n.buffer, n.byteOffset, r * a);
		return Array.from({ length: r }, (e, n) => t(o, n * a, !1));
	};
}
var u = (() => {
	let e = {
		size: 1,
		read: (e) => e.u8(),
		array: (e, t) => e.slice(0, t)
	}, t = {
		size: 1,
		read: (e) => e.u8() !== 0,
		array: (e, t) => Array.from(e.subarray(0, t), (e) => e !== 0)
	}, n = {
		size: 1,
		read: (e) => e.i8(),
		array: (e, t) => new Int8Array(e.slice(0, t).buffer)
	}, r = {
		size: 2,
		read: (e) => e.u16(),
		array: l(Uint16Array, (e, t, n) => e.getUint16(t, n))
	}, i = {
		size: 2,
		read: (e) => e.i16(),
		array: l(Int16Array, (e, t, n) => e.getInt16(t, n))
	}, a = {
		size: 4,
		read: (e) => e.u32(),
		array: l(Uint32Array, (e, t, n) => e.getUint32(t, n))
	}, o = {
		size: 4,
		read: (e) => e.i32(),
		array: l(Int32Array, (e, t, n) => e.getInt32(t, n))
	}, s = {
		size: 4,
		read: (e) => e.f32(),
		array: l(Float32Array, (e, t, n) => e.getFloat32(t, n))
	}, c = {
		size: 8,
		read: (e) => e.f64(),
		array: l(Float64Array, (e, t, n) => e.getFloat64(t, n))
	}, u = (e) => ({
		size: 8,
		read: (t) => e ? t.i64() : t.u64(),
		array: (t, n, r) => {
			let i = new DataView(t.buffer, t.byteOffset, n * 8);
			return Array.from({ length: n }, (t, n) => e ? i.getBigInt64(n * 8, r) : i.getBigUint64(n * 8, r));
		}
	});
	return {
		UInt8: e,
		char: e,
		bool: t,
		SInt8: n,
		UInt16: r,
		"unsigned short": r,
		SInt16: i,
		short: i,
		UInt32: a,
		"unsigned int": a,
		"Type*": a,
		SInt32: o,
		int: o,
		float: s,
		double: c,
		UInt64: u(!1),
		"unsigned long long": u(!1),
		FileSize: u(!1),
		SInt64: u(!0),
		"long long": u(!0)
	};
})();
function d(n) {
	let r = (n.metaFlags & c) !== 0, i = (e, t) => t ? (t) => {
		let n = e(t);
		return t.align(), n;
	} : e, a = u[n.type];
	if (a && n.children.length === 0) return i(a.read, r);
	if (n.type === "string") return (t) => {
		let n = t.count(), r = e.decode(t.take(n));
		return t.align(), r;
	};
	if (n.type === "TypelessData") return i((e) => e.take(e.count()), r);
	let o = n.children[0];
	if (o && o.type === "Array") {
		t(o.children.length === 2, `invalid TypeTree array ${n.name}`);
		let e = o.children[1], a = r || (o.metaFlags & c) !== 0, s = u[e.type];
		if (s && e.children.length === 0 && (e.metaFlags & c) === 0) return i((e) => {
			let t = e.count(), n = e.take(t * s.size);
			return s.array(n, t, e.little);
		}, a);
		let l = d(e);
		return i((t) => {
			let n = t.count();
			e.byteSize > 0 && t.ensure(n * e.byteSize);
			let r = Array(n);
			for (let e = 0; e < n; e++) r[e] = l(t);
			return r;
		}, a);
	}
	if (n.children.length === 0) return n.byteSize === 0 ? i(() => ({}), r) : () => {
		throw Error(`unsupported TypeTree leaf ${n.type} ${n.name}`);
	};
	let s = n.children.map((e) => [e.name, d(e)]);
	return i((e) => {
		let t = {};
		for (let [n, r] of s) t[n] = r(e);
		return t;
	}, r);
}
function f(n) {
	let r = n.count(1 << 20), i = n.count(1 << 26);
	t(r > 0, "missing embedded TypeTree");
	let a = Array(r);
	for (let e = 0; e < r; e++) {
		n.u16();
		let r = n.u8();
		n.u8();
		let i = n.u32(), o = n.u32(), s = n.i32();
		n.i32();
		let c = n.i32();
		t(n.u64() === 0n, "managed-reference TypeTrees are not supported"), a[e] = {
			level: r,
			typeOffset: i,
			nameOffset: o,
			byteSize: s,
			metaFlags: c
		};
	}
	let o = n.take(i), c = (t) => {
		let n = (t & 2147483648) == 0, r = n ? o : s, i = n ? t : t & 2147483647, a = r.indexOf(0, i);
		return e.decode(r.subarray(i, a < 0 ? r.length : a));
	}, l = [], u = null;
	for (let e of a) {
		let n = {
			type: c(e.typeOffset),
			name: c(e.nameOffset),
			byteSize: e.byteSize,
			metaFlags: e.metaFlags,
			children: []
		};
		t(e.level <= l.length, "invalid TypeTree nesting"), l.length = e.level, e.level === 0 ? u = n : l[e.level - 1].children.push(n), l.push(n);
	}
	return u;
}
function p(e) {
	let i = new n(e);
	i.u32(), i.u32();
	let a = i.u32();
	i.u32(), t(a === 22, `unsupported SerializedFile version ${a}`);
	let o = i.u8();
	i.take(3);
	let s = i.u32(), c = r(i.i64(), "file size"), l = r(i.i64(), "data offset");
	i.i64(), t(c === e.length, "SerializedFile size mismatch"), i.little = o === 0;
	let u = i.cstring(), p = i.i32();
	t(i.u8() === 1, "SerializedFile without TypeTrees");
	let m = [];
	for (let e = i.count(65536); e > 0; e--) {
		let e = i.i32();
		i.u8();
		let t = i.i16();
		e === 114 && i.take(16), i.take(16);
		let n = f(i);
		i.take(i.count(1 << 20) * 4), m.push({
			classId: e,
			typeName: n.type,
			scriptTypeIndex: t,
			read: d(n)
		});
	}
	let h = /* @__PURE__ */ new Map(), g = i.offset, _ = i.little;
	for (let a = i.count(1 << 24); a > 0; a--) {
		i.align();
		let a = i.i64(), o = r(i.i64(), "object offset") + l, s = i.u32(), u = m[i.i32()];
		t(u && o + s <= c && !h.has(a), `invalid object entry ${a}`);
		let d;
		h.set(a, {
			pathId: a,
			classId: u.classId,
			typeName: u.typeName,
			scriptTypeIndex: u.scriptTypeIndex,
			byteStart: o,
			byteSize: s,
			read() {
				if (d === void 0) {
					let r = new n(e.subarray(o, o + s), _);
					d = u.read(r), t(r.offset === s, `object ${a} (class ${u.classId}): ${s - r.offset} bytes unread`);
				}
				return d;
			}
		});
	}
	for (let e = i.count(1 << 20); e > 0; e--) i.i32(), i.align(), i.i64();
	let v = [];
	for (let e = i.count(65536); e > 0; e--) {
		i.cstring(), i.take(16);
		let e = i.i32();
		v.push({
			type: e,
			path: i.cstring()
		});
	}
	return t(i.count(65536) === 0, "SerializedFile reference types are not supported"), i.cstring(), t(i.offset === 48 + s, "SerializedFile metadata size mismatch"), {
		unityVersion: u,
		targetPlatform: p,
		objects: h,
		externals: v,
		objectTableOffset: g
	};
}
//#endregion
export { p as n, o as r, n as t };
