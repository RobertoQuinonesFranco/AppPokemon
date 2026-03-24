import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, FlatList, Image, TouchableOpacity, RefreshControl } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router"; // 👈 recarga al volver a la pestaña

const STORAGE_KEY = "@coleccion_pokemon";

type ItemColeccion = { id: number; name: string; count: number };

export default function ColeccionScreen() {
  const [coleccion, setColeccion] = useState<ItemColeccion[]>([]);
  const [total, setTotal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const cargar = async () => {
    const dataStr = await AsyncStorage.getItem(STORAGE_KEY);
    if (!dataStr) {
      setColeccion([]);
      setTotal(0);
      return;
    }

    // Soporta tanto objeto {name: {…}} como array guardado accidentalmente
    let arr: ItemColeccion[] = [];
    try {
      const parsed = JSON.parse(dataStr);
      if (Array.isArray(parsed)) {
        arr = parsed as ItemColeccion[];
      } else if (parsed && typeof parsed === "object") {
        arr = Object.values(parsed) as ItemColeccion[];
      }
    } catch {
      arr = [];
    }

    // Limpieza: evita duplicados por nombre
    const map: Record<string, ItemColeccion> = {};
    for (const it of arr) {
      const key = (it?.name ?? "").toLowerCase();
      if (!key) continue;
      if (!map[key]) map[key] = { id: it.id, name: it.name, count: it.count || 0 };
      else map[key].count += it.count || 0;
    }
    const finalArr = Object.values(map).sort((a, b) => a.id - b.id);

    setColeccion(finalArr);
    setTotal(finalArr.reduce((s, it) => s + (it.count || 0), 0));
  };

  useEffect(() => {
    cargar(); // primera carga
  }, []);

  useFocusEffect(
    useCallback(() => {
      // se dispara cada vez que entras a la pestaña
      cargar();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await cargar();
    setRefreshing(false);
  };

  const borrarColeccion = async () => {
    await AsyncStorage.removeItem(STORAGE_KEY);
    setColeccion([]);
    setTotal(0);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Colección</Text>
      <Text style={styles.subtitle}>
        Total de cartas: <Text style={styles.highlight}>{total}</Text> · Únicos:{" "}
        <Text style={styles.highlight}>{coleccion.length}</Text>
      </Text>

      {coleccion.length === 0 ? (
        <View style={{ alignItems: "center", marginTop: 40 }}>
          <Text style={{ color: "#999", fontSize: 16 }}>Aún no tienes Pokémon guardados </Text>
          <Text style={{ color: "#666", marginTop: 6, fontSize: 12 }}>
            Guarda desde la pantalla “Comparar” con 💾 Guardar en Colección
          </Text>
        </View>
      ) : (
        <FlatList
          data={coleccion}
          keyExtractor={(item) => item.name}
          numColumns={2}
          columnWrapperStyle={{ justifyContent: "space-between" }}
          contentContainerStyle={{ paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#12BFC7" />}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Image
                source={{
                  uri: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${item.id}.png`,
                }}
                style={styles.image}
              />
              <Text style={styles.name}>{item.name.toUpperCase()}</Text>
              <Text style={styles.count}>×{item.count}</Text>
            </View>
          )}
        />
      )}

      {coleccion.length > 0 && (
        <TouchableOpacity onPress={borrarColeccion} style={styles.btnClear}>
          <Text style={styles.btnTxt}>🗑 Borrar colección</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0b0b0c", paddingTop: 40, paddingHorizontal: 10 },
  title: { color: "#fff", fontSize: 22, fontWeight: "900", textAlign: "center", marginBottom: 6 },
  subtitle: { color: "#ccc", textAlign: "center", marginBottom: 10 },
  highlight: { color: "#050d0dff", fontWeight: "800" },

  card: {
    backgroundColor: "#eeeeefff",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    marginBottom: 14,
    flex: 1,
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: "#2ad3dcff",
  },
  image: { width: 100, height: 100, marginBottom: 6 },
  name: { color: "#090909ff", fontWeight: "800", fontSize: 14, textAlign: "center" },
  count: { color: "#0b0e0fff", fontWeight: "700", fontSize: 14, marginTop: 2 },

  btnClear: {
    backgroundColor: "#d9534f",
    borderRadius: 10,
    padding: 10,
    marginHorizontal: 60,
    alignItems: "center",
  },
  btnTxt: { color: "#fff", fontWeight: "800" },
});
