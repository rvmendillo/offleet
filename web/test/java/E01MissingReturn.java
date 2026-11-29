import java.util.*;
// EXPECT: compile error
public class E01MissingReturn {
    static int f(int x) { if (x > 0) return 1; }
    public static void main(String[] args) { }
}
