import java.util.*;
// EXPECT: compile error
public class E27Ternary {
    static int f(boolean b) { return b ? "x" : 1; }
    public static void main(String[] args) { }
}
