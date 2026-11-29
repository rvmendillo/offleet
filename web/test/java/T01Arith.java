import java.util.*;

public class T01Arith {
    static int si = 7;
    static long sl = 1L << 40;
    static final int K = 3 * 7;
    static final String CS = "con" + "st" + K;

    static int f(int x) { return x * 2; }
    static long f(long x) { return x * 3; }
    static double f(double x) { return x / 2; }
    static String g(Object o) { return "obj"; }
    static String g(Integer o) { return "Integer"; }
    static String g(int o) { return "int"; }
    static String g(long o) { return "long"; }
    static String h(long o) { return "h-long"; }
    static String h(Integer o) { return "h-Integer"; }
    static String v(int... xs) { return "varargs" + xs.length; }
    static String v(int a, int b) { return "two"; }

    public static void main(String[] args) {
        int max = Integer.MAX_VALUE, min = Integer.MIN_VALUE;
        System.out.println(max + 1);
        System.out.println(min - 1);
        System.out.println(max * 2);
        System.out.println(min / -1);
        System.out.println(min % -1);
        System.out.println(-7 / 2 + " " + -7 % 2 + " " + 7 / -2 + " " + 7 % -2);
        System.out.println(Math.abs(min) + " " + Math.abs(-5) + " " + Math.abs(-5L) + " " + Math.abs(-2.5));
        long big = Long.MAX_VALUE;
        System.out.println(big + 1);
        System.out.println(Long.MIN_VALUE / -1);
        System.out.println(123456789L * 987654321L);
        System.out.println(123456789 * 987654321);
        System.out.println((long) 123456789 * 987654321);
        System.out.println(1 << 31);
        System.out.println(1 << 32);
        System.out.println(1 << 33);
        System.out.println(1L << 63);
        System.out.println(1L << 64);
        System.out.println(-1 >>> 28);
        System.out.println(-1 >> 28);
        System.out.println(-1L >>> 60);
        System.out.println(-16 >>> 2);
        System.out.println(8 >> -1);
        System.out.println(5 & 3 | 8 ^ 6);
        System.out.println(~5 + " " + ~(-1L));
        int x = 10;
        x += 3.7;
        System.out.println(x);
        x -= 0.5;
        System.out.println(x);
        x *= 1.5;
        System.out.println(x);
        x /= 0.3;
        System.out.println(x);
        x <<= 33;
        System.out.println(x);
        short s = 32767;
        s++;
        System.out.println(s);
        s += 100000;
        System.out.println(s);
        byte b = 127;
        b++;
        System.out.println(b);
        b = (byte) 200;
        System.out.println(b);
        b >>= 1;
        System.out.println(b);
        char c = 'a';
        c++;
        System.out.println(c);
        c += 2;
        System.out.println(c);
        System.out.println(c + 1);
        System.out.println((char) (c + 1));
        System.out.println('a' + 'b');
        System.out.println("" + 'a' + 'b');
        System.out.println('a' + "b" + 'c');
        System.out.println(1 + 2 + "3" + 4 + 5);
        char z = 65535;
        z++;
        System.out.println((int) z);
        char[] cs = {'x', 'y'};
        System.out.println(cs);
        System.out.println("cs=" + String.valueOf(cs));
        System.out.println((int) 3.99 + " " + (int) -3.99 + " " + (int) 1e20 + " " + (int) -1e20 + " " + (int) Double.NaN);
        System.out.println((long) 1e19 + " " + (long) -1e19 + " " + (long) 3.7 + " " + (long) Double.NaN);
        System.out.println((char) 65 + " " + (char) 65601 + " " + (int) (char) -1);
        System.out.println((short) 40000 + " " + (byte) -129 + " " + (short) -1L + " " + (byte) 1e10);
        System.out.println((int) 2147483648L + " " + (int) 4294967296L + " " + (int) -2147483649L);
        System.out.println((float) 0.1 + " " + (double) 0.1f + " " + 0.1f + " " + 1.0f / 3);
        System.out.println(0.1 + 0.2);
        System.out.println(1.0 / 3);
        System.out.println(2.0 / 3 * 3);
        System.out.println(100.0 + " " + 1e7 + " " + 1e6 + " " + 0.001 + " " + 0.0001 + " " + 123456789.0 + " " + 1e-10);
        System.out.println(1.0 / 0 + " " + -1.0 / 0 + " " + 0.0 / 0 + " " + -0.0 + " " + (0.0 == -0.0));
        System.out.println(Double.compare(0.0, -0.0) + " " + Double.compare(Double.NaN, 1) + " " + (Double.NaN == Double.NaN));
        System.out.println(5 / 2.0 + " " + 5 / 2 + " " + 5 % 2.5 + " " + -5.5 % 2);
        System.out.println(Math.max(1, 2L) + " " + Math.max(1, 2.0) + " " + Math.min(-0.0, 0.0) + " " + Math.max(-0.0, 0.0));
        System.out.println(Math.round(2.5) + " " + Math.round(-2.5) + " " + Math.round(2.4f) + " " + Math.round(-0.5) + " " + Math.round(Double.NaN));
        System.out.println(Math.floor(-1.5) + " " + Math.ceil(-1.5) + " " + Math.sqrt(2) + " " + Math.pow(2, 10) + " " + Math.pow(2, 0.5));
        System.out.println(Math.floorDiv(-7, 2) + " " + Math.floorMod(-7, 2) + " " + Math.floorMod(7, -2) + " " + Math.floorDiv(7L, -2L));
        System.out.println(Math.hypot(3, 4) + " " + Math.cbrt(27) + " " + Math.log10(1000) + " " + Math.signum(-3.2) + " " + Math.rint(2.5) + " " + Math.rint(3.5));
        try { System.out.println(Math.addExact(max, 1)); } catch (ArithmeticException e) { System.out.println("caught " + e.getMessage()); }
        try { System.out.println(Math.multiplyExact(1L << 62, 4L)); } catch (ArithmeticException e) { System.out.println("caught " + e.getMessage()); }
        try { System.out.println(Math.toIntExact(1L << 40)); } catch (ArithmeticException e) { System.out.println("caught " + e.getMessage()); }
        try { System.out.println(5 / (x - x)); } catch (ArithmeticException e) { System.out.println("caught " + e); }
        try { System.out.println(5L % (long) (x - x)); } catch (ArithmeticException e) { System.out.println("caught " + e); }
        System.out.println(5.0 / (x - x));
        System.out.println(Integer.toBinaryString(-8) + " " + Integer.toHexString(255) + " " + Integer.toHexString(-1) + " " + Integer.toOctalString(8));
        System.out.println(Long.toBinaryString(-1L).length() + " " + Long.toHexString(-255L) + " " + Integer.toString(255, 16) + " " + Integer.toString(-255, 2) + " " + Long.toString(-255L, 36));
        System.out.println(Integer.bitCount(-1) + " " + Integer.bitCount(12345) + " " + Long.bitCount(-1L) + " " + Integer.highestOneBit(100) + " " + Integer.lowestOneBit(100));
        System.out.println(Integer.numberOfLeadingZeros(1) + " " + Integer.numberOfTrailingZeros(8) + " " + Integer.numberOfTrailingZeros(0) + " " + Long.numberOfTrailingZeros(1L << 40) + " " + Long.numberOfLeadingZeros(1));
        System.out.println(Integer.reverse(1) + " " + Integer.reverseBytes(0x01020304) + " " + Integer.signum(-9) + " " + Long.signum(9L) + " " + Integer.rotateLeft(1, 33));
        System.out.println(Integer.parseInt("-123") + " " + Integer.parseInt("+77") + " " + Integer.parseInt("ff", 16) + " " + Integer.valueOf("42") + " " + Long.parseLong("-9223372036854775808"));
        System.out.println(Integer.compare(3, 5) + " " + Long.compare(5, 3) + " " + Character.compare('b', 'a') + " " + Boolean.compare(true, false) + " " + "b".compareTo("abc"));
        System.out.println(Integer.MAX_VALUE + Integer.MIN_VALUE + " " + Short.MAX_VALUE + " " + Byte.MIN_VALUE + " " + (int) Character.MAX_VALUE + " " + Long.MIN_VALUE);
        System.out.println(Double.MAX_VALUE + " " + Double.MIN_VALUE + " " + Float.MAX_VALUE + " " + Float.MIN_VALUE);
        System.out.println(Double.parseDouble("1e3") + " " + Double.parseDouble("  -2.5  ") + " " + Double.valueOf("3") + " " + Float.parseFloat("0.1"));
        System.out.println(f(3) + " " + f(3L) + " " + f(3.0) + " " + f('a') + " " + f((short) 4));
        System.out.println(g(1) + " " + g(1L) + " " + g(Integer.valueOf(1)) + " " + g("s") + " " + g('c') + " " + h(5) + " " + v(1, 2) + " " + v(1) + " " + v() + " " + v(1, 2, 3));
        Integer i1 = 127, i2 = 127, i3 = 128, i4 = 128;
        System.out.println((i1 == i2) + " " + (i3 == i4) + " " + i3.equals(i4) + " " + (i3 == 128) + " " + (i3 + 0 == i4));
        Long l1 = 127L, l2 = 127L, l3 = 1000L, l4 = 1000L;
        System.out.println((l1 == l2) + " " + (l3 == l4) + " " + l3.equals(l4) + " " + l3.equals(1000) + " " + new Integer(5).equals(5));
        Character c1 = 'a', c2 = 'a';
        System.out.println((c1 == c2) + " " + c1.compareTo('c') + " " + (char) (c1 + 1));
        Integer boxed = 5;
        boxed++;
        boxed += 10;
        System.out.println(boxed + " " + (boxed > 10) + " " + (boxed * 2));
        Double dd = 2.5;
        System.out.println(dd + 1 + " " + dd.intValue() + " " + dd.compareTo(3.0) + " " + Double.valueOf(0.0).equals(-0.0) + " " + Double.valueOf(Double.NaN).equals(Double.NaN));
        Object o = 42;
        System.out.println(o instanceof Integer ? "int " + o : "other");
        Object o2 = 'q';
        System.out.println(o2 instanceof Character ? "char " + o2 : "other");
        System.out.println(true ? 1 : 2.0);
        System.out.println(false ? 'a' : 98);
        System.out.println(true ? 'a' : x);
        System.out.println(true ? (Integer) null : "x");
        long lsum = 0;
        for (int i = 0; i < 100000; i++) lsum += i * (long) i;
        System.out.println(lsum);
        int isum = 0;
        for (int i = 0; i < 100000; i++) isum += i * i;
        System.out.println(isum);
        System.out.println(si + " " + sl + " " + K + " " + CS + " " + (CS == "const21"));
        double acc = 0;
        for (int i = 1; i <= 10; i++) acc += 1.0 / i;
        System.out.println(acc);
        float facc = 0;
        for (int i = 1; i <= 10; i++) facc += 1.0f / i;
        System.out.println(facc);
        System.out.println(0.1f + 0.2f);
        System.out.println((double) (0.1f + 0.2f));
        System.out.println(1e16 + " " + 1.0E-3 + " " + 9999999.0 + " " + 1.0E7 + " " + 12345.678f + " " + 1.0e-5f + " " + 3.4e38f);
        System.out.println(Long.MAX_VALUE / 2 * 3);
        System.out.println(Integer.MIN_VALUE == -Integer.MIN_VALUE);
        System.out.println((byte) (b + 200) + " " + (b + 200));
        int[] arr = new int[3];
        arr[0] += 5;
        arr[1]++;
        ++arr[2];
        arr[2] *= 7;
        System.out.println(Arrays.toString(arr));
        long[] la = {1L << 62, 3};
        la[0] *= 4;
        la[1] -= Long.MAX_VALUE;
        System.out.println(Arrays.toString(la));
        char[] ca = {'a', 'z'};
        ca[0] += 1;
        ca[1]++;
        System.out.println(Arrays.toString(ca) + " " + new String(ca));
        double[] da = {1.5, -0.0};
        da[0] /= 0;
        System.out.println(Arrays.toString(da));
        int k = 5;
        k = k++ + ++k;
        System.out.println(k);
        int m = 3;
        m += m++ * --m;
        System.out.println(m);
        int[] ia = {0, 0, 0};
        int idx = 0;
        ia[idx++] = idx++;
        System.out.println(Arrays.toString(ia) + " " + idx);
        System.out.println(010 + 0x1F + 0b101 + 1_000_000);
        System.out.println('A' + "" + '\t' + "|" + "\\" + "\"" + '\'');
        System.out.println(Integer.toString(Integer.MIN_VALUE) + Long.toString(Long.MAX_VALUE));
        System.out.println(Character.getNumericValue('z') + " " + Character.getNumericValue('7') + " " + Character.digit('f', 16) + " " + Character.forDigit(11, 16));
        System.out.println(Character.isDigit('5') + " " + Character.isLetter('_') + " " + Character.isLetterOrDigit('a') + " " + Character.isWhitespace('\t') + " " + Character.isUpperCase('A') + " " + Character.toUpperCase('q') + " " + Character.toLowerCase('Q'));
    }
}
