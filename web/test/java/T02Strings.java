import java.util.*;

public class T02Strings {
    static String show(String[] a) { return a.length + Arrays.toString(a); }

    public static void main(String[] args) {
        String a = "hello", b = "hel" + "lo", c = new String("hello"), d = a.substring(0), e = a.substring(1);
        final String fin = "hel";
        String nonFin = "hel";
        System.out.println((a == b) + " " + (a == c) + " " + a.equals(c) + " " + (a == d) + " " + (a == c.intern()) + " " + (fin + "lo" == a) + " " + (nonFin + "lo" == a));
        System.out.println((a.substring(0, 5) == a) + " " + (a.trim() == a) + " " + (a.toLowerCase() == a) + " " + (a.toUpperCase() == a) + " " + ("  x ".trim() == "x") + " " + a.concat("").equals(a));
        System.out.println(e + " " + a.charAt(1) + " " + a.indexOf('l') + " " + a.lastIndexOf('l') + " " + a.indexOf("lo") + " " + a.indexOf('l', 3) + " " + a.indexOf("z") + " " + a.indexOf("", 9));
        System.out.println(a.contains("ell") + " " + a.startsWith("he") + " " + a.startsWith("l", 2) + " " + a.endsWith("lo") + " " + a.isEmpty() + " " + "".isEmpty() + " " + "  ".isBlank());
        System.out.println(a.replace('l', 'L') + " " + a.replace("ll", "") + " " + "aaa".replace("a", "ab") + " " + "abc".replace("", "-"));
        System.out.println("Hello World".toLowerCase() + " " + "straße".toUpperCase() + " " + "ÀÉÎ".toLowerCase() + " " + "  pad  ".strip() + "|" + "  pad  ".stripLeading() + "|" + "  pad  ".stripTrailing() + "|");
        System.out.println("b".compareTo("a") + " " + "apple".compareTo("apricot") + " " + "ab".compareTo("abc") + " " + "B".compareToIgnoreCase("a") + " " + "Hello".equalsIgnoreCase("hELLO"));
        System.out.println("abc".hashCode() + " " + "".hashCode() + " " + "The quick brown fox".hashCode() + " " + "ñ€😀".hashCode());
        System.out.println(String.join("-", "a", "b", "c") + " " + String.join("/", List.of("x", "y")) + " " + String.valueOf(3.0) + " " + String.valueOf(true) + " " + String.valueOf('z') + " " + String.valueOf(10L));
        System.out.println("ab".repeat(3) + "|" + "x".repeat(0) + "|" + "abc".toCharArray().length + " " + new String(new char[]{'o', 'k'}) + " " + String.valueOf(new char[]{'h', 'i', '!'}, 1, 2));
        System.out.println(show("a,b,,c,,".split(",")) + " " + show("a,b,,c,,".split(",", -1)) + " " + show("a,b,c".split(",", 2)) + " " + show("".split(",")) + " " + show(",a".split(",")));
        System.out.println(show("a1b22c333".split("\\d+")) + " " + show("  hello   world  ".trim().split("\\s+")) + " " + show("a.b.c".split("\\.")) + " " + show("abc".split("")) + " " + show("a|b".split("\\|")));
        System.out.println(show("boo:and:foo".split("o")) + " " + show("boo:and:foo".split("o", -1)) + " " + show("x".split("x")) + " " + show("xx".split("x")) + " " + show(" a b".split(" ")));
        System.out.println("a1b2c3".replaceAll("[0-9]", "#") + " " + "hello world".replaceAll("(\\w+) (\\w+)", "$2 $1") + " " + "aaa".replaceFirst("a", "b") + " " + "x.y".replaceAll(".", "_") + " " + "Tab\tEnd".replaceAll("\\s", "_"));
        System.out.println("abc123".matches("[a-z]+\\d+") + " " + "abc".matches("ab") + " " + "2024-01-05".matches("\\d{4}-\\d{2}-\\d{2}") + " " + "A man, a plan".replaceAll("[^A-Za-z]", "").toLowerCase());
        StringBuilder sb = new StringBuilder("abc");
        sb.append(1).append('x').append(2.5).append(true).append((Object) null).append(new char[]{'!', '?'}).append(3L).append(1.5f);
        System.out.println(sb + " " + sb.length());
        sb.insert(0, "S").insert(2, 9).reverse();
        System.out.println(sb);
        sb.setCharAt(0, 'Z');
        sb.deleteCharAt(1).delete(0, 2).replace(0, 1, "RR");
        System.out.println(sb + " " + sb.indexOf("x") + " " + sb.charAt(2) + " " + sb.substring(3) + " " + sb.substring(1, 3));
        sb.setLength(3);
        System.out.println("[" + sb + "]" + sb.isEmpty() + " " + new StringBuilder().isEmpty() + " " + new StringBuilder("ab").compareTo(new StringBuilder("ac")));
        StringBuilder sb2 = new StringBuilder();
        for (int i = 0; i < 5; i++) sb2.append(i).append(',');
        if (sb2.length() > 0) sb2.setLength(sb2.length() - 1);
        System.out.println(sb2.toString() + " " + new StringBuilder("racecar").reverse().toString().equals("racecar"));
        System.out.println(String.format("%d|%5d|%-5d|%05d|%,d|%+d|%x|%X|%o|%08.3f", 42, 42, 42, 42, 1234567, 5, 255, 255, 8, 3.14159));
        System.out.println(String.format("%.2f %.1f %.0f %.3f %.2f %.1f %f %.2f", 2.675, 0.35, 2.5, 1.0005, -1.005, 0.05, 1.0 / 3, 1e10));
        System.out.println(String.format("%s|%10s|%-10s|%.3s|%c|%b|%%|%n", "hi", "right", "left", "truncate", 'c', true).trim());
        System.out.println(String.format("%s %s %s %s", 1, 2.5, 'c', null) + " " + String.format("%5.1f|%-8.2f|", 3.14159, 2.0) + String.format("%e", 12345.678));
        System.out.println(String.format("%,.2f %,d %d %s", 1234567.891, -1234567, Long.MAX_VALUE, List.of(1, 2)));
        System.out.printf("%d + %d = %d%n", 2, 3, 5);
        System.out.println(Character.isLetter('é') + " " + Character.isDigit('٣') + " " + Character.isAlphabetic('中') + " " + Character.isUpperCase('É') + " " + Character.toUpperCase('ß') + " " + (int) Character.toLowerCase('İ'));
        int letters = 0, digits = 0, upper = 0, lower = 0, ws = 0, lod = 0;
        for (char ch = 0; ch < 2000; ch++) {
            if (Character.isLetter(ch)) letters++;
            if (Character.isDigit(ch)) digits++;
            if (Character.isUpperCase(ch)) upper++;
            if (Character.isLowerCase(ch)) lower++;
            if (Character.isWhitespace(ch)) ws++;
            if (Character.isLetterOrDigit(ch)) lod++;
        }
        System.out.println(letters + " " + digits + " " + upper + " " + lower + " " + ws + " " + lod);
        int caseDiff = 0;
        for (char ch = 0; ch < 1000; ch++) caseDiff += Character.toUpperCase(ch) - ch + Character.toLowerCase(ch);
        System.out.println(caseDiff);
        String s = "abcabcbb";
        Map<Character, Integer> last = new HashMap<>();
        int best = 0;
        for (int l = 0, r = 0; r < s.length(); r++) {
            char ch = s.charAt(r);
            if (last.containsKey(ch)) l = Math.max(l, last.get(ch) + 1);
            last.put(ch, r);
            best = Math.max(best, r - l + 1);
        }
        System.out.println(best + " " + last);
        String text = "the quick brown fox jumps over the lazy dog the end";
        Map<String, Integer> freq = new TreeMap<>();
        for (String w : text.split(" ")) freq.merge(w, 1, Integer::sum);
        System.out.println(freq);
        char[] chars = "dcba".toCharArray();
        Arrays.sort(chars);
        System.out.println(new String(chars) + " " + String.valueOf(chars, 1, 2) + " " + chars.length);
        System.out.println("a" + null + 1 + 'c' + 2.0 + true + 'x' + 1L + 'y');
        String nul = null;
        System.out.println("x" + nul + " " + (nul + "y"));
        Object obj = "str";
        System.out.println(obj.equals("str") + " " + obj.hashCode() + " " + obj);
        System.out.println("Mississippi".chars().filter(ch -> ch == 's').count() + " " + "abc".chars().sum());
        System.out.println(Integer.parseInt("0012") + " " + Integer.valueOf(-0) + " " + "tab\there".length() + " " + "é".length() + " " + "😀".length() + " " + "😀".codePointAt(0));
        for (String bad : new String[]{"", "12a", "2147483648", " 1", "+", "-"}) {
            try { Integer.parseInt(bad); System.out.println("parsed " + bad); }
            catch (NumberFormatException ex) { System.out.println(ex.getMessage()); }
        }
        try { "abc".charAt(5); } catch (StringIndexOutOfBoundsException ex) { System.out.println(ex.getMessage()); }
        try { "abc".substring(2, 1); } catch (StringIndexOutOfBoundsException ex) { System.out.println(ex.getMessage()); }
        try { "abc".substring(-1); } catch (StringIndexOutOfBoundsException ex) { System.out.println(ex.getMessage()); }
        try { new StringBuilder("ab").deleteCharAt(5); } catch (StringIndexOutOfBoundsException ex) { System.out.println(ex.getClass().getSimpleName().length() > 0 ? "sioobe" : ""); }
    }
}
