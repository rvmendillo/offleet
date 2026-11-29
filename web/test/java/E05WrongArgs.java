import java.util.*;
// EXPECT: compile error
public class E05WrongArgs {
    static int g(int a, int b) { return a + b; } static int f() { return g(1); }
    public static void main(String[] args) { }
}
