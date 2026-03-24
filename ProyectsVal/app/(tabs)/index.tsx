import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";



type PokeBasic = { name: string; url: string };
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

export default function PokemonesIndex() {
  const [query, setQuery] = useState("");               // buscar por id o nombre
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // listado paginado
  const [page, setPage] = useState(0);
  const LIMIT = 24;

  // datos
  const [items, setItems] = useState<PokeFull[]>([]);
  const cache = useRef<Map<number, PokeFull>>(new Map());

  // util: sacar id del URL de especie
  const getIdFromURL = (url: string) => {
    const parts = url.split("/").filter(Boolean);
    return Number(parts[parts.length - 1]);
  };

  const getSprite = (p: PokeFull) =>
    p?.sprites?.other?.["official-artwork"]?.front_default ??
    p?.sprites?.front_default ??
    null;

  const fetchPokemon = async (idOrName: string | number): Promise<PokeFull> => {
    const res = await fetch(`${BASE}/pokemon/${idOrName.toString().toLowerCase().trim()}`);
    if (!res.ok) throw new Error(`No encontrado: ${idOrName}`);
    const data: PokeFull = await res.json();
    cache.current.set(data.id, data);
    return data;
  };

  const fetchPage = async (pageIndex: number) => {
    const offset = pageIndex * LIMIT;
    const res = await fetch(`${BASE}/pokemon?limit=${LIMIT}&offset=${offset}`);
    if (!res.ok) throw new Error("Error al cargar la lista");
    const data: { results: PokeBasic[] } = await res.json();

    // traer en paralelo el detalle mínimo de cada poke (para mostrar atributos)
    const detailed = await Promise.all(
      data.results.map(async (it) => {
        const id = getIdFromURL(it.url);
        if (cache.current.has(id)) return cache.current.get(id)!;
        return await fetchPokemon(id);
      })
    );
    return detailed;
  };

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const detailed = await fetchPage(page);
      setItems(detailed);
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "No se pudo cargar.");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      cache.current.clear();
      await loadList();
    } finally {
      setRefreshing(false);
    }
  }, [loadList]);

  // Buscar: si es vacío => lista; si es número o texto => trae 1
  const [searchResult, setSearchResult] = useState<PokeFull | null>(null);
  const debounce = useRef<NodeJS.Timeout | null>(null);

  const handleSearchChange = (text: string) => {
    setQuery(text);
    setSearchResult(null);

    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(async () => {
      const q = text.trim();
      if (!q) return;

      try {
        setLoading(true);
        const data = await fetchPokemon(q);
        setSearchResult(data);
      } catch (e) {
        setSearchResult(null);
      } finally {
        setLoading(false);
      }
    }, 450);
  };

  const dataToRender = useMemo(() => {
    if (query.trim().length > 0) {
      return searchResult ? [searchResult] : [];
    }
    return items;
  }, [query, items, searchResult]);

  const renderStat = (s: PokeStat) => (
    <View key={s.stat.name} style={styles.statRow}>
      <Text style={styles.statName}>{s.stat.name.toUpperCase()}</Text>
      <View style={styles.barBg}>
        <View style={[styles.barFill, { width: `${Math.min(100, s.base_stat)}%` }]} />
      </View>
      <Text style={styles.statVal}>{s.base_stat}</Text>
    </View>
  );

  const Card = ({ p }: { p: PokeFull }) => {
    const sprite = getSprite(p);
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.title}>
            #{p.id.toString().padStart(4, "0")} • {p.name.toUpperCase()}
          </Text>
          <View style={styles.typesWrap}>
            {p.types.map((t) => (
              <View key={t.slot} style={styles.typeChip}>
                <Text style={styles.typeTxt}>{t.type.name}</Text>
              </View>
            ))}
          </View>
        </View>

        {sprite ? (
          <Image source={{ uri: sprite }} style={styles.sprite} resizeMode="contain" />
        ) : (
          <View style={[styles.sprite, styles.spritePlaceholder]}>
            <Text>Sin imagen</Text>
          </View>
        )}

        <View style={styles.hw}>
          <Text style={styles.hwTxt}>Altura: {(p.height / 10).toFixed(1)} m</Text>
          <Text style={styles.hwTxt}>Peso: {(p.weight / 10).toFixed(1)} kg</Text>
        </View>

        <View style={styles.statsBlock}>{p.stats.slice(0, 5).map(renderStat)}</View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.screenTitle}>Pokédex</Text>

      <TextInput
        placeholder="Buscar por ID o nombre (ej. 25 o pikachu)"
        value={query}
        onChangeText={handleSearchChange}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
        placeholderTextColor="#999"
      />

      {loading && dataToRender.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator />
          <Text style={{ marginTop: 8 }}>Cargando…</Text>
        </View>
      ) : (
        <FlatList
          data={dataToRender}
          keyExtractor={(item) => String(item.id)}
          numColumns={2}
          columnWrapperStyle={{ gap: 12 }}
          contentContainerStyle={{ padding: 12, gap: 12 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => <Card p={item} />}
          ListEmptyComponent={
            query.trim().length > 0 ? (
              <View style={styles.center}>
                <Text>No se encontró “{query}”.</Text>
              </View>
            ) : null
          }
        />
      )}

      {/* Paginación visible solo cuando NO hay búsqueda */}
      {query.trim().length === 0 && (
        <View style={styles.pager}>
          <TouchableOpacity
            style={[styles.pageBtn, page === 0 && styles.pageBtnDisabled]}
            disabled={page === 0 || loading}
            onPress={() => setPage((p) => Math.max(0, p - 1))}
          >
            <Text style={styles.pageTxt}>Anterior</Text>
          </TouchableOpacity>

          <Text style={styles.pageIndicator}>Página {page + 1}</Text>

          <TouchableOpacity
            style={styles.pageBtn}
            disabled={loading}
            onPress={() => setPage((p) => p + 1)}
          >
            <Text style={styles.pageTxt}>Próxima</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0b0b0c" },
  screenTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#ffffffff",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  input: {
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: "#f9090971",
    borderWidth: 1,
    borderColor: "#eae9f1ff",
    borderRadius: 12,
    color: "#fff",
    paddingHorizontal: 14,
    height: 44,
  },
  center: { alignItems: "center", justifyContent: "center", padding: 24 },
  card: {
    flex: 1,
    backgroundColor: "#e2e6f4ff",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "#0c0d0eff",
  },
  cardHeader: { gap: 6 },
  title: { color: "#0f0303ff", fontWeight: "800", fontSize: 14 },
  typesWrap: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  typeChip: {
    backgroundColor: "#1f2430",
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  typeTxt: { color: "#cfd6ff", fontWeight: "600", fontSize: 12, textTransform: "capitalize" },
  sprite: { width: "100%", height: 130, marginTop: 8 },
  spritePlaceholder: { alignItems: "center", justifyContent: "center", backgroundColor: "#0f1117" },
  hw: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  hwTxt: { color: "#030201ff", fontSize: 12 },
  statsBlock: { marginTop: 8, gap: 6 },
  statRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  statName: { color: "#060b13ff", width: 70, fontSize: 10 },
  barBg: { flex: 1, height: 8, backgroundColor: "#1e2634", borderRadius: 8, overflow: "hidden" },
  barFill: { height: 8, backgroundColor: "#6aa7ff" },
  statVal: { color: "#cbd5e1", width: 36, textAlign: "right", fontSize: 10 },
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#1a1f2a",
    backgroundColor: "#0b0b0c",
  },
  pageBtn: {
    backgroundColor: "#1e2634",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  pageBtnDisabled: { opacity: 0.4 },
  pageTxt: { color: "#fff", fontWeight: "700" },
  pageIndicator: { color: "#9aa3b2", fontWeight: "600" },
});





