import java.util.*;

public class T04Maps {
    public static void main(String[] args) {
        // HashMap iteration order with Integer keys across several resizes
        Map<Integer, Integer> hm = new HashMap<>();
        for (int i = 0; i < 100; i++) hm.put((i * 37) % 101 - 30, i);
        System.out.println(hm);
        System.out.println(hm.keySet());
        for (int i = 0; i < 100; i += 3) hm.remove((i * 37) % 101 - 30);
        System.out.println(hm.values());
        // String keys
        Map<String, Integer> sm = new HashMap<>();
        String[] ws = "the quick brown fox jumps over the lazy dog and then some more words appear here to force resizing of tables".split(" ");
        for (String w : ws) sm.merge(w, 1, Integer::sum);
        System.out.println(sm);
        for (Map.Entry<String, Integer> e : sm.entrySet()) if (e.getValue() > 1) e.setValue(e.getValue() * 100);
        System.out.println(sm.entrySet());
        // Character keys + getOrDefault counting
        Map<Character, Integer> cm = new HashMap<>();
        for (char c : "mississippi river banks".toCharArray()) cm.put(c, cm.getOrDefault(c, 0) + 1);
        System.out.println(cm);
        // computeIfAbsent / merge resize timing (13 keys)
        Map<Integer, List<Integer>> groups = new HashMap<>();
        for (int i = 0; i < 13; i++) groups.computeIfAbsent(i * 16, k -> new ArrayList<>()).add(i);
        System.out.println(groups.keySet());
        Map<Integer, Integer> merged = new HashMap<>();
        for (int i = 0; i < 13; i++) merged.merge(i * 16 + 1, 1, Integer::sum);
        System.out.println(merged);
        Map<Integer, Integer> put13 = new HashMap<>();
        for (int i = 0; i < 13; i++) put13.put(i * 16 + 1, 1);
        System.out.println(put13);
        Map<Integer, Integer> comp = new HashMap<>();
        for (int i = 0; i < 20; i++) comp.compute(i % 7 * 33, (k, v) -> v == null ? 1 : v + 1);
        System.out.println(comp + " " + comp.computeIfPresent(0, (k, v) -> null) + " " + comp);
        System.out.println(comp.putIfAbsent(33, 99) + " " + comp.putIfAbsent(5, 6) + " " + comp.replace(5, 7) + " " + comp.remove(66) + " " + comp.containsValue(7) + " " + comp);
        // HashMap(int) capacity and copy constructor
        Map<Integer, String> cap = new HashMap<>(4);
        for (int i = 20; i > 0; i -= 2) cap.put(i, "v" + i);
        System.out.println(cap + " " + new HashMap<>(cap) + " " + new TreeMap<>(cap).firstKey());
        // Long / negative keys, null key and value
        Map<Long, String> lm = new HashMap<>();
        lm.put(-1L, "neg"); lm.put(1L << 40, "big"); lm.put(0L, "zero"); lm.put(null, "null-key"); lm.put(7L, null);
        System.out.println(lm + " " + lm.get(null) + " " + lm.containsKey(7L) + " " + lm.get(7L) + " " + lm.getOrDefault(7L, "def"));
        // LinkedHashMap insertion & access order, LRU via removeEldestEntry
        Map<String, Integer> lhm = new LinkedHashMap<>();
        lhm.put("z", 1); lhm.put("a", 2); lhm.put("m", 3); lhm.put("a", 4);
        System.out.println(lhm);
        LinkedHashMap<Integer, Integer> lru = new LinkedHashMap<>(16, 0.75f, true) {
            protected boolean removeEldestEntry(Map.Entry<Integer, Integer> eldest) { return size() > 3; }
        };
        lru.put(1, 1); lru.put(2, 2); lru.put(3, 3); lru.get(1); lru.put(4, 4); lru.getOrDefault(3, 0); lru.put(5, 5);
        System.out.println(lru + " " + lru.keySet());
        // TreeMap
        TreeMap<Integer, String> tm = new TreeMap<>();
        for (int i : new int[]{50, 20, 80, 10, 30, 70, 90, 25, 35}) tm.put(i, "v" + i);
        System.out.println(tm + " " + tm.firstKey() + " " + tm.lastKey() + " " + tm.floorKey(33) + " " + tm.ceilingKey(33) + " " + tm.lowerKey(10) + " " + tm.higherKey(90));
        System.out.println(tm.floorEntry(26) + " " + tm.ceilingEntry(26).getValue() + " " + tm.headMap(30) + " " + tm.headMap(30, true) + " " + tm.tailMap(70) + " " + tm.subMap(20, 50));
        System.out.println(tm.descendingMap() + " " + tm.descendingKeySet() + " " + tm.navigableKeySet().headSet(30) + " " + tm.pollFirstEntry() + " " + tm.pollLastEntry() + " " + tm);
        NavigableMap<Integer, String> view = tm.subMap(20, true, 70, false);
        view.remove(25);
        System.out.println(view + " " + tm + " " + view.firstKey() + " " + view.lastEntry() + " " + view.size() + " " + view.floorKey(100) + " " + view.ceilingKey(0));
        NavigableMap<Integer, String> dv = tm.descendingMap();
        System.out.println(dv.firstKey() + " " + dv.floorKey(33) + " " + dv.ceilingKey(33) + " " + dv.headMap(35) + " " + dv.tailMap(35, true));
        Iterator<Integer> tit = tm.keySet().iterator();
        while (tit.hasNext()) if (tit.next() % 20 == 0) tit.remove();
        System.out.println(tm);
        TreeMap<String, Integer> rev = new TreeMap<>(Comparator.reverseOrder());
        for (String w : "delta alpha charlie bravo echo".split(" ")) rev.put(w, w.length());
        System.out.println(rev + " " + rev.firstEntry() + " " + rev.headMap("charlie"));
        TreeMap<String, Integer> ci = new TreeMap<>(String.CASE_INSENSITIVE_ORDER == null ? null : Comparator.comparing(String::toLowerCase));
        ci.put("B", 1); ci.put("a", 2); ci.put("b", 3);
        System.out.println(ci);
        // HashSet / LinkedHashSet / TreeSet
        Set<Integer> hs = new HashSet<>();
        for (int i = 0; i < 40; i++) hs.add((i * 53) % 97);
        System.out.println(hs);
        hs.removeIf(x -> x % 3 == 0);
        System.out.println(hs + " " + hs.size() + " " + hs.contains(53));
        Set<String> sset = new HashSet<>(Arrays.asList(ws));
        System.out.println(sset);
        Set<String> lhs = new LinkedHashSet<>(Arrays.asList(ws));
        System.out.println(lhs);
        TreeSet<Integer> ts = new TreeSet<>(hs);
        System.out.println(ts.first() + " " + ts.last() + " " + ts.floor(50) + " " + ts.ceiling(50) + " " + ts.lower(5) + " " + ts.higher(95) + " " + ts.headSet(20) + " " + ts.tailSet(90, false) + " " + ts.subSet(10, 30));
        System.out.println(ts.descendingSet().first() + " " + ts.pollFirst() + " " + ts.pollLast() + " " + ts.size());
        Set<Integer> a = new HashSet<>(List.of(1, 2, 3, 4)), b = new HashSet<>(List.of(3, 4, 5));
        Set<Integer> inter = new HashSet<>(a); inter.retainAll(b);
        Set<Integer> uni = new TreeSet<>(a); uni.addAll(b);
        Set<Integer> diff = new HashSet<>(a); diff.removeAll(b);
        System.out.println(inter + " " + uni + " " + diff + " " + a.containsAll(inter) + " " + a.equals(new HashSet<>(List.of(4, 3, 2, 1))) + " " + a.hashCode());
        Set<List<Integer>> listSet = new HashSet<>();
        listSet.add(List.of(1, 2)); listSet.add(Arrays.asList(1, 2)); listSet.add(new ArrayList<>(List.of(2, 1)));
        System.out.println(listSet.size() + " " + listSet.contains(List.of(2, 1)));
        Map<String, List<String>> anagrams = new HashMap<>();
        for (String w : new String[]{"eat", "tea", "tan", "ate", "nat", "bat"}) {
            char[] k = w.toCharArray();
            Arrays.sort(k);
            anagrams.computeIfAbsent(new String(k), x -> new ArrayList<>()).add(w);
        }
        System.out.println(anagrams + " " + new ArrayList<>(anagrams.values()));
        Map<Integer, Integer> counts = new TreeMap<>(Collections.reverseOrder());
        for (int v : new int[]{3, 1, 3, 2, 3, 1}) counts.merge(v, 1, Integer::sum);
        StringBuilder sb = new StringBuilder();
        counts.forEach((k, v) -> sb.append(k).append('x').append(v).append(' '));
        System.out.println(sb.toString().trim() + " " + counts.entrySet().iterator().next().getKey());
        Map<String, Integer> sorted = new LinkedHashMap<>();
        sm.entrySet().stream().sorted(Map.Entry.<String, Integer>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey())).limit(4).forEach(e -> sorted.put(e.getKey(), e.getValue()));
        System.out.println(sorted);
        Map<Integer, String> mof = Map.of(1, "a", 2, "b");
        System.out.println(mof.get(1) + mof.get(2) + " " + mof.size() + " " + Map.entry("k", 9));
        try { mof.put(3, "c"); } catch (UnsupportedOperationException e) { System.out.println("immutable map"); }
        Map<String, Integer> eq1 = new HashMap<>(Map.of("x", 1, "y", 2)), eq2 = new TreeMap<>(Map.of("y", 2, "x", 1));
        System.out.println(eq1.equals(eq2) + " " + eq1.hashCode() + " " + eq2.hashCode() + " " + new TreeMap<>(eq1));
        try { for (Integer k : hm.keySet()) if (k > 0) hm.remove(k); } catch (ConcurrentModificationException e) { System.out.println("map CME"); }
        try { new TreeMap<String, Integer>().firstKey(); } catch (NoSuchElementException e) { System.out.println("empty treemap"); }
        try { new TreeMap<String, Integer>().put(null, 1); } catch (NullPointerException e) { System.out.println("null key treemap"); }
    }
}
