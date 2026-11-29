import java.util.*;

public class T05Treeify {
    public static void main(String[] args) {
        Map<Integer, Integer> m = new HashMap<>();
        for (int i = 0; i < 40; i++) m.put(i * 64, i);
        System.out.println(m.keySet());
        for (int i = 0; i < 40; i += 4) m.remove(i * 64);
        System.out.println(m.keySet());
        Map<Integer, Integer> m2 = new HashMap<>();
        for (int i = 0; i < 70; i++) m2.put(i * 128 + (i % 2), i);
        System.out.println(m2.keySet());
        Set<String> s = new HashSet<>();
        for (String w : new String[]{"Aa", "BB", "AaAa", "AaBB", "BBAa", "BBBB", "AaAaAa", "AaAaBB", "AaBBAa", "AaBBBB", "BBAaAa", "BBAaBB", "BBBBAa", "BBBBBB"}) s.add(w);
        System.out.println(s);
        Map<Integer, Integer> m3 = new HashMap<>();
        for (int i = 0; i < 30; i++) m3.computeIfAbsent(i * 64, k -> k);
        System.out.println(m3.keySet());
    }
}
