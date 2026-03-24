import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";

type PokeType = { slot: number; type: { name: string } };
type PokeStat = { base_stat: number; stat: { name: string } };
type PokeFull = {
  id: number;
  name: string;
  height: number;
  weight: number;
  sprites: {
    front_default: string | null;
    other?: { ["official-artwork"]?: { front_default: string | null } };
  };
  types: PokeType[];
  stats: PokeStat[];
};

const BASE = "https://pokeapi.co/api/v2";
const MAX_ID = 1025;
const STORAGE_KEY = "@coleccion_pokemon";

export default function CompararScreen() {
  const [qA, setQA] = useState("pikachu");
  const [qB, setQB] = useState("charmander");

  const [pA, setPA] = useState<PokeFull | null>(null);
  const [pB, setPB] = useState<PokeFull | null>(null);

  const [loadingA, setLoadingA] = useState(false);
  const [loadingB, setLoadingB] = useState(false);

  const [peleando, setPeleando] = useState(false);
  const [resultadoFinal, setResultadoFinal] = useState<string | null>(null);

  const animA = useRef(new Animated.Value(0)).current;
  const animB = useRef(new Animated.Value(0)).current;

  const getSprite = (p: PokeFull | null) =>
    p?.sprites?.other?.["official-artwork"]?.front_default ??
    p?.sprites?.front_default ??
    null;

  // ---- FETCH ----
  const fetchPokemon = async (idOrName: string | number): Promise<PokeFull> => {
    const res = await fetch(`${BASE}/pokemon/${idOrName.toString().toLowerCase().trim()}`);
    if (!res.ok) throw new Error(`No encontrado: ${idOrName}`);
    const data: PokeFull = await res.json();
    return data;
  };

  const loadA = useCallback(async () => {
    const q = qA.trim();
    if (!q) return;
    try {
      setLoadingA(true);
      const data = await fetchPokemon(q);
      setPA(data);
    } catch {
      setPA(null);
      Alert.alert("No encontrado", `No pude cargar "${q}".`);
    } finally {
      setLoadingA(false);
    }
  }, [qA]);

  const loadB = useCallback(async () => {
    const q = qB.trim();
    if (!q) return;
    try {
      setLoadingB(true);
      const data = await fetchPokemon(q);
      setPB(data);
    } catch {
      setPB(null);
      Alert.alert("No encontrado", `No pude cargar "${q}".`);
    } finally {
      setLoadingB(false);
    }
  }, [qB]);

  // ---- STATS / PELEA ----
  const stat = (p: PokeFull | null, key: string) =>
    p?.stats.find((s) => s.stat.name.toLowerCase() === key)?.base_stat ?? 0;

  const totalStats = (p: PokeFull | null) =>
    p ? p.stats.reduce((a, s) => a + s.base_stat, 0) : 0;

  const comparar = () => {
    if (!pA || !pB) {
      Alert.alert("Faltan Pokémon", "Carga ambos Pokémon antes de enfrentarlos.");
      return;
    }
    setPeleando(true);
    setResultadoFinal(null);

    Animated.parallel([
      Animated.timing(animA, {
        toValue: 1,
        duration: 700,
        easing: Easing.bounce,
        useNativeDriver: true,
      }),
      Animated.timing(animB, {
        toValue: -1,
        duration: 700,
        easing: Easing.bounce,
        useNativeDriver: true,
      }),
    ]).start(() => {
      const scoreA = totalStats(pA);
      const scoreB = totalStats(pB);

      let ganador = "";
      if (scoreA > scoreB) ganador = pA.name;
      else if (scoreB > scoreA) ganador = pB.name;
      else {
        const atkA = stat(pA, "attack");
        const atkB = stat(pB, "attack");
        ganador = atkA > atkB ? pA.name : atkB > atkA ? pB.name : "EMPATE";
      }

      setResultadoFinal(ganador.toUpperCase());
      setTimeout(() => {
        Animated.parallel([
          Animated.timing(animA, { toValue: 0, duration: 400, useNativeDriver: true }),
          Animated.timing(animB, { toValue: 0, duration: 400, useNativeDriver: true }),
        ]).start(() => setPeleando(false));
      }, 1200);
    });
  };

  // ---- GUARDAR EN COLECCIÓN ----
  const addOrInc = async (poke: PokeFull) => {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const data = raw ? JSON.parse(raw) : {};
    const key = poke.name.toLowerCase();
    if (!data[key]) {
      data[key] = { id: poke.id, name: poke.name, count: 1 };
    } else {
      data[key].count = (data[key].count || 0) + 1;
    }
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  };

  const guardarPokemon = async (poke: PokeFull | null) => {
    if (!poke) {
      Alert.alert(" Nada que guardar", "Carga un Pokémon primero.");
      return;
    }
    try {
      await addOrInc(poke);
      Alert.alert("Guardado", `${poke.name.toUpperCase()} agregado a tu colección.`);
    } catch {
      Alert.alert("Error", "No se pudo guardar el Pokémon.");
    }
  };

  // navegación
  const irAtras = () => router.back();
  const irInicio = () => router.replace("/(tabs)/index");

  return (
    <View style={styles.container}>
      {/* Top bar */}
      <Text style={styles.title}> Enfrentamiento Pokémon </Text>

      {/* Buscadores */}
      <View style={styles.searchRow}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.label}>Pokémon A</Text>
          <TextInput
            value={qA}
            onChangeText={setQA}
            style={styles.input}
            placeholder="nombre o ID"
            placeholderTextColor="#aaa"
          />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TouchableOpacity style={styles.btnLoad} onPress={loadA} disabled={loadingA}>
              {loadingA ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnLoadTxt}>Cargar A</Text>}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.btnSave}
              onPress={() => guardarPokemon(pA)}
              disabled={!pA}
            >
              <Text style={styles.btnSaveTxt}>Guardar </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.label}>Pokémon B</Text>
          <TextInput
            value={qB}
            onChangeText={setQB}
            style={styles.input}
            placeholder="nombre o ID"
            placeholderTextColor="#aaa"
          />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TouchableOpacity style={styles.btnLoad} onPress={loadB} disabled={loadingB}>
              {loadingB ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnLoadTxt}>Cargar B</Text>}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.btnSave}
              onPress={() => guardarPokemon(pB)}
              disabled={!pB}
            >
              <Text style={styles.btnSaveTxt}> Guardar </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <TouchableOpacity
        onPress={comparar}
        style={[styles.btnFight, peleando && { opacity: 0.5 }]}
        disabled={peleando}
      >
        <Text style={styles.btnFightTxt}>Enfrentar</Text>
      </TouchableOpacity>

      <ScrollView contentContainerStyle={{ padding: 14 }}>
        <View style={styles.cardsRow}>
          <Animated.View
            style={{
              transform: [{ translateX: animA.interpolate({ inputRange: [-1, 1], outputRange: [0, -30] }) }],
            }}
          >
            <CardPokemon
              p={pA}
              title="Carta A"
              spriteUri={getSprite(pA)}
              ganador={resultadoFinal === pA?.name.toUpperCase()}
              onSave={() => guardarPokemon(pA)}
            />
          </Animated.View>

          <Animated.View
            style={{
              transform: [{ translateX: animB.interpolate({ inputRange: [-1, 1], outputRange: [0, 30] }) }],
            }}
          >
            <CardPokemon
              p={pB}
              title="Carta B"
              spriteUri={getSprite(pB)}
              ganador={resultadoFinal === pB?.name.toUpperCase()}
              onSave={() => guardarPokemon(pB)}
            />
          </Animated.View>
        </View>

        {resultadoFinal && (
          <View style={styles.resultBox}>
            {resultadoFinal === "EMPATE" ? (
              <Text style={styles.resultText}>🟰 ¡Empate!</Text>
            ) : (
              <Text style={styles.resultText}>Gana {resultadoFinal}!</Text>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function CardPokemon({
  p,
  spriteUri,
  title,
  ganador,
  onSave,
}: {
  p: PokeFull | null;
  spriteUri: string | null;
  title: string;
  ganador: boolean;
  onSave: () => void;
}) {
  return (
    <View style={[styles.card, ganador && styles.cardWinner]}>
      <Text style={styles.cardTitle}>{title}</Text>
      {p ? (
        <>
          <Text style={styles.name}>#{p.id} • {p.name.toUpperCase()}</Text>
          {spriteUri && <Image source={{ uri: spriteUri }} style={styles.sprite} />}
          <Text style={styles.hw}>Altura: {(p.height / 10).toFixed(1)} m</Text>
          <Text style={styles.hw}>Peso: {(p.weight / 10).toFixed(1)} kg</Text>
          <Text style={styles.totalTxt}>Total: {p.stats.reduce((a, s) => a + s.base_stat, 0)}</Text>

          {/* Botón Guardar en la carta */}
          <TouchableOpacity onPress={onSave} style={styles.btnSaveCard}>
            <Text style={{ color: "#fff", fontWeight: "800" }}>Guardar</Text>
          </TouchableOpacity>
        </>
      ) : (
        <Text style={{ color: "#999" }}>Sin datos</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#040405e0", paddingTop: 40 },
  title: { textAlign: "center", color: "#fff", fontWeight: "800", fontSize: 20, marginBottom: 14 },

  searchRow: { flexDirection: "row", gap: 10, paddingHorizontal: 10 },
  label: { color: "#ccc", fontWeight: "700" },
  input: {
    backgroundColor: "#1b1b1d",
    borderRadius: 10,
    color: "#fff",
    paddingHorizontal: 10,
    height: 42,
  },
  btnLoad: {
    backgroundColor: "#12BFC7",
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
    flex: 1,
  },
  btnLoadTxt: { color: "#fff", fontWeight: "700" },

  btnSave: {
    borderWidth: 1,
    borderColor: "#12BFC7",
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
    flex: 1,
  },
  btnSaveTxt: { color: "#12BFC7", fontWeight: "800" },

  btnFight: {
    backgroundColor: "#d9534f",
    marginHorizontal: 80,
    marginVertical: 10,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  btnFightTxt: { color: "#fff", fontWeight: "800", fontSize: 16 },

  cardsRow: { flexDirection: "row", justifyContent: "space-around", marginTop: 20 },

  card: {
    backgroundColor: "#ffffffe1",
    padding: 10,
    borderRadius: 14,
    width: 160,
    borderWidth: 1,
    borderColor: "#1f2430",
    alignItems: "center",
  },
  cardWinner: { borderColor: "#12BFC7", shadowColor: "#12BFC7", shadowOpacity: 0.8, shadowRadius: 10 },
  cardTitle: { color: "#aaa", marginBottom: 5 },
  name: { color: "#121111ff", fontWeight: "800", fontSize: 13, textAlign: "center" },
  sprite: { width: 100, height: 100, marginVertical: 6 },
  hw: { color: "#2d2626ff", fontSize: 12 },
  totalTxt: { color: "#121111", fontWeight: "700", marginTop: 4 },

  btnSaveCard: {
    marginTop: 8,
    backgroundColor: "#12BFC7",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },

  resultBox: { marginTop: 20, alignItems: "center" },
  resultText: { color: "#12BFC7", fontSize: 20, fontWeight: "900" },
});
