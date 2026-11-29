import java.util.*;

public class T08Control {
    static class InsufficientFunds extends Exception {
        final int needed;
        InsufficientFunds(String msg, int needed) { super(msg); this.needed = needed; }
    }
    static class Wrapped extends RuntimeException {
        Wrapped(Throwable cause) { super("wrapped", cause); }
    }

    static int withdraw(int bal, int amt) throws InsufficientFunds {
        if (amt > bal) throw new InsufficientFunds("need more", amt - bal);
        return bal - amt;
    }

    @SuppressWarnings("finally")
    static int finallyReturn() {
        try { return 1; } finally { return 2; }
    }
    static String order() {
        StringBuilder sb = new StringBuilder();
        try {
            sb.append("try;");
            throw new IllegalStateException("boom");
        } catch (IllegalArgumentException e) {
            sb.append("iae;");
        } catch (IllegalStateException | ArithmeticException e) {
            sb.append("multi:").append(e.getMessage()).append(';');
        } finally {
            sb.append("finally;");
        }
        return sb.toString();
    }
    static int tryCount = 0;
    static int sideEffects() {
        int x = 1;
        try { x = 2; return x; } finally { x = 3; tryCount += x; }
    }
    static int depth(int n) { return n == 0 ? 0 : 1 + depth(n - 1); }
    static String classify(int n) {
        switch (n % 5) {
            case 0: return "zero";
            case 1:
            case 2: return "small";
            case 3: { String s = "three"; return s; }
            default: return "other";
        }
    }
    static int days(String m) {
        return switch (m) {
            case "feb" -> 28;
            case "apr", "jun", "sep", "nov" -> 30;
            default -> { if (m.isEmpty()) throw new IllegalArgumentException("empty"); yield 31; }
        };
    }
    static String grade(char c) {
        String r;
        switch (c) {
            case 'A' -> r = "excellent";
            case 'B', 'C' -> r = "ok";
            default -> r = "?";
        }
        return r;
    }

    public static void main(String[] args) {
        try { System.out.println(withdraw(10, 3)); System.out.println(withdraw(10, 30)); }
        catch (InsufficientFunds e) { System.out.println(e.getMessage() + " " + e.needed + " " + e); }
        System.out.println(finallyReturn() + " " + order() + " " + sideEffects() + " " + tryCount);
        try { throw new Wrapped(new ArithmeticException("inner")); }
        catch (RuntimeException e) { System.out.println(e.getMessage() + " <- " + e.getCause().getMessage() + " " + (e.getCause() instanceof ArithmeticException)); }
        try {
            try { int[] a = new int[2]; a[2] = 1; }
            finally { System.out.println("inner finally"); }
        } catch (ArrayIndexOutOfBoundsException e) { System.out.println("caught " + e.getMessage()); }
        try { Object o = null; o.toString(); } catch (NullPointerException e) { System.out.println("npe caught"); }
        try { String s = null; s.length(); } catch (Exception e) { System.out.println("exception caught: " + (e instanceof NullPointerException)); }
        try { depth(1_000_000); } catch (StackOverflowError e) { System.out.println("stack overflow caught"); }
        try { throw new Error("custom error"); } catch (Throwable t) { System.out.println(t); }
        try { List.of(1).iterator().next(); new ArrayList<Integer>().iterator().next(); } catch (NoSuchElementException e) { System.out.println("nsee"); }
        try { Integer x = null; int y = x; System.out.println(y); } catch (NullPointerException e) { System.out.println("unboxing npe"); }
        try { Map<String, Integer> m = new HashMap<>(); int v = m.get("missing"); System.out.println(v); } catch (NullPointerException e) { System.out.println("map unboxing npe"); }
        try { Object o = List.of(1); String s = (String) o; System.out.println(s); } catch (ClassCastException e) { System.out.println("cce"); }
        try { int[] neg = new int[-1]; System.out.println(neg.length); } catch (NegativeArraySizeException e) { System.out.println("neg size " + e.getMessage()); }
        try { throw new UnsupportedOperationException(); } catch (RuntimeException e) { System.out.println(e + " " + e.getMessage()); }
        outer:
        for (int i = 0; i < 5; i++) {
            for (int j = 0; j < 5; j++) {
                if (j == 3) continue outer;
                if (i == 3) break outer;
                System.out.print(i * 10 + j + " ");
            }
        }
        System.out.println();
        int k = 0;
        do { k += 3; } while (k < 10);
        int w = 100;
        while (true) { w /= 3; if (w < 5) break; }
        System.out.println(k + " " + w);
        block: {
            if (k > 5) break block;
            System.out.println("not printed");
        }
        for (int i = 0, j = 10; i < j; i += 3, j--) System.out.print(i + ":" + j + " ");
        System.out.println();
        StringBuilder sb = new StringBuilder();
        for (int n = 0; n < 8; n++) sb.append(classify(n)).append(',');
        System.out.println(sb + " " + days("feb") + " " + days("jun") + " " + days("jan") + " " + grade('A') + grade('C') + grade('Z'));
        try { days(""); } catch (IllegalArgumentException e) { System.out.println("switch threw " + e.getMessage()); }
        int x = 7;
        String desc = x > 5 ? x > 6 ? "big" : "medium" : "small";
        System.out.println(desc);
        long big = 0;
        for (int i = 0; i < 70; i++) big = big * 2 + 1;
        int wrap = 1;
        for (int i = 0; i < 40; i++) wrap *= 3;
        System.out.println(big + " " + wrap);
        int count = 0;
        for (char c = 'a'; c <= 'z'; c++) if ("aeiou".indexOf(c) >= 0) count++;
        System.out.println(count);
        boolean flag = false;
        int calls = 0;
        if (flag && (++calls > 0)) System.out.println("no");
        if (flag & (++calls > 0)) System.out.println("no");
        if (!flag || (++calls > 0)) System.out.println("calls=" + calls);
        flag |= true;
        flag &= calls == 1;
        flag ^= true;
        System.out.println(flag);
        int[] arr = {3, 1, 2};
        int idx = 0;
        arr[idx++] = arr[idx] * 10;
        System.out.println(Arrays.toString(arr) + " " + idx);
        var list = new ArrayList<String>();
        var n = 5;
        for (var i = 0; i < n; i++) list.add("v" + i);
        for (var s : list) System.out.print(s);
        System.out.println();
        int total = 0;
        Iterator<String> it = list.iterator();
        while (it.hasNext()) { String s = it.next(); if (s.endsWith("2")) continue; total += s.length(); }
        System.out.println(total);
        assert total > 100 : "assertions are disabled by default";
        System.out.println("after assert");
    }
}
