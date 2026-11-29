import java.util.*;
// EXPECT: compile error
public class E14Dup {
    static void f() { int a = 1; int a = 2; }
    public static void main(String[] args) { }
}
