import java.util.*;
// EXPECT: compile error
public class E28LongIndex {
    static int f(int[] a, long i) { return a[i]; }
    public static void main(String[] args) { }
}
