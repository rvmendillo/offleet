import java.util.*;
// EXPECT: compile error
public class E02Uninit {
    static int f() { int x; return x + 1; }
    public static void main(String[] args) { }
}
