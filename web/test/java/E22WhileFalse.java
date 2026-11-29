import java.util.*;
// EXPECT: compile error
public class E22WhileFalse {
    static void f() { while (false) { int x = 1; } }
    public static void main(String[] args) { }
}
