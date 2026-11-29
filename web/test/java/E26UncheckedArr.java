import java.util.*;
// EXPECT: compile error
public class E26UncheckedArr {
    static void f() { int[] a = {1, 2}; String s = a[0]; }
    public static void main(String[] args) { }
}
